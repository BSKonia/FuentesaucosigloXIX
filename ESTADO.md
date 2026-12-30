# Estado

**Calle principal y plaza a calidad final: hecho (27 de diciembre de 2026).** Antes, el trozo de 150 m, con visto bueno, y el paso 3A. Del paso 2 solo falta medir en un móvil, que el usuario hará más adelante. **3B, puertas abiertas: listo para que el usuario lo pruebe** (`PLAN.md`). Lo siguiente es 3C, trato.

## Cómo abrirlo

`npm run dev` y abrir http://127.0.0.1:5173 en Chrome.

Direcciones útiles: `?momento=1812-junio`, `?momento=1800-junio&quien=minon` (`bandolero`, `miliciano`), `?luz=noche`, `?calidad=ligera` (`media`, `alta`, `ultra`). La partida apagada, con encargos y requisas: `?historia=1`.

## Qué hay

- **Puertas abiertas:** al acercarse a una puerta, se abre. Se entra a pie en el mesón (portal, cocina, cuarto y cuadra) y en 364 casas. El reparto y los muebles salen del sitio que hay y del oficio de la familia; dentro está quien a esa hora está en casa según el censo. De noche se cierran (la taberna, más tarde; el mesón, nunca). Todo es INV, salvo que el mesón y los oficios existieron.
- **Sin interior:** las casas con poco sitio, las tres del trozo hechas en Blender, las iglesias, el convento, y las casas de los diez vecinos con nombre.
- **Luz de dentro:** la calle entra por la puerta y las ventanas; lumbre, horno, fragua y candiles alumbran sin sombras propias.
- **El arriero a la vista,** con cámara por detrás en carro, a pie y a caballo. V cambia a primera persona; la rueda acerca y aleja.
- **Caballo:** paso, trote y galope. Va atado al carro, del ronzal o montado.
- **Mula:** se engancha y desengancha, y se lleva del ronzal, sola o con el carro.
- **Carácter:** energía, sed, miedo y confianza, sin números en pantalla. Beben en pozos, fuente y arroyo.
- **Horas:** sol y luna calculados para la fecha y el lugar, noche con farol y ventanas, campana cada hora. `datos/ritmo.json`.
- **Mando y táctil.**
- **Villa de 1802:** 45 calles más, plaza con soportales y consistorio, convento, casas de sillería, espadaña de San Juan, veinte pozos, fuentes Cohahices y molino.
- De 1B-0: llegada de 5,9 minutos, campos en tres momentos y vida en el camino.

- **Acabado del paso 2:** nueve materiales fotografiados, cal desprendida, huecos con fondo, rejas, balcones, aleros, chimeneas; soportales con vivienda encima; Santa María y San Juan según fotos y LiDAR.

- **Gente:** nueve tipos de vecino y tres de soldado, en cuatro niveles de detalle; el arriero usa el primero. Cara con piel fotográfica (`pieles.webp`), rasgos propios de cada tipo (`CARAS`) y dos mezclas que varían de una persona a otra (`MEZCLA`). Los hombres se descubren en la iglesia y el clero lleva sotana. `herramientas/gente/vestir.py`, `mundo/gente.ts`.
- **Animales:** caballo, mula y burro sobre un esqueleto común de 25 tramos y marcha propia. `herramientas/animales/`, `mundo/equido.ts`. Los originales están en `models/`, fuera de git.
- **Árboles, viñas, garbanzos, pozos y cruceros** rehechos. `mundo/arboles.ts`, `vegetacion.ts`, `villa.ts`.

- **Subsuelo:** tres túneles y doce bodegas. Se baja a pie, con E, por las portezuelas de fachada, las trampillas de las iglesias y una caseta del campo. Abajo solo se dibuja el subsuelo y la villa queda en pausa. La roca se genera al acercarse (`mundo/subsuelo.ts`); formas, choques y suelo en `sim/subsuelo.ts`. En la escalera la cámara pasa a primera persona. Las rutas `bodegas-1808` y `bodegas-1812` de `herramientas/jugar.ts` lo recorren, y `VSYNC=1 … medir.ts bajar` mide los tirones (sin `VSYNC` salen esperas falsas de la gráfica). Dos vueltas de revisión independiente: bodegas 6→7, túneles 5→6, portezuelas 6,5, viñas 5,5→6,5, trigo 7→6,5; después se quitaron las manchas negras, los estirones y los fallos del candil, sin nota nueva. Después el usuario no encontró ninguna: 188 de 200 portezuelas estaban cerradas y eran iguales, un vecino cerca se quedaba con la E y la de la calle Derecha daba a un corral sin salida. Ahora las doce tienen hoja abierta, ramo, cántaro y candil; cerradas quedan unas 50, con tranca; M y una flecha llevan a la más cercana; el menú de pausa tiene una lista que deja delante de cada una; y una prueba comprueba que se llega andando desde la plaza. Rutas nuevas: `puertas-1808` y `puertas-1812`. Trigo: el suelo y las plantas usan el mismo desvío, los bordes llevan hierba y las matas de media distancia son parejas. Flojo: montón de paja liso; desde alto, el trigo aún se ve en matas.

- **Diez vecinos con rutina:** casa, oficio y jornada de diario, martes de mercado y domingo. Salen con la antelación que pide el camino, sin correr; si no da tiempo, se quita la tarea. Con T, y al saltar días, quedan donde les toca. `sim/vecinos.ts`, `caminos.ts` (rutas a pie) y `puertas.ts` (la puerta es la misma para el dibujo y para quien entra).

- **2.200 personas** en unas 520 casas, con edad, oficio y jornada: agua, campo, taller a la puerta, compra, lavadero, escuela, juegos, taberna, misa y tertulia. `sim/censo.ts`, `sim/multitud.ts`, `datos/censo.json`. Solo tiene cuerpo quien está a menos de 130 m y al aire libre; más lejos, un bulto sencillo. Todo INV salvo lo que dice cada nota.
- **Mercado** los martes hasta la 1:40, con catorce puestos. En mayo de 1808 se llega en martes; en julio de 1812, en domingo.
- **28 corrales** con ovejas, vacas, bueyes, cerdos, cabras, burros y gallinas, en patios con tapia; tres rebaños salen al amanecer y vuelven a la tarde. Los portillos se abren y se cierran con E. `datos/corrales.json`, `mundo/corrales.ts`, `mundo/bichos.ts`.
- **Dibujo del gentío** de una vez por tipo y detalle, con los huesos en una textura. `mundo/tropel.ts`. Tope por calidad: 110, 200, 360 y 520 personas.

- **Trozo a calidad final,** solo en Alta y Ultra. Ligera y Media no lo usan. `sim/tramo.ts` marca el sitio.
  - Luz: `mundo/luz.ts`, `mundo/imagen.ts` (oclusión, bruma con haces, exposición, color) y nubes de un cielo real.
  - Suelo: `mundo/suelo.ts`, pintado por `herramientas/tramo/suelo.py`: roderas, huellas, piedras, empedrado.
  - Plantas: `mundo/flora.ts`, mata a mata cerca y en láminas lejos.
  - Casas 120, 9 y 151 y dos tapias: `herramientas/tramo/casas.py` (Blender), `fachadas.py`, `mundo/casas.ts`. La planta es la del Catastro.
  - Carro: `herramientas/tramo/carro.py` (Blender), con las medidas de antes; la física no cambia. Pelo, crin, cuero y zalea en `mundo/equido.ts` y `mundo/casas.ts`.

- **Nombre de la calle** en pantalla; N lo quita. `sim/rotulo.ts`.
- **Cuatro calidades** con elección automática. `mundo/calidad.ts`.

- **Calle principal y plaza a calidad final** (solo en Alta y Ultra): muros ricos en toda la villa (`mundo/muros.ts`), segundo trozo de suelo fino de 200 × 364 m a 5 cm (`sim/tramo.ts`, `herramientas/tramo/plano_calle.ts` y `calle.py`, que se ejecuta después de `suelo.py`), hierba al pie de los muros, corrales y puestos con madera vieja, y soportales con zapatas y fondo. Dos vueltas de revisión independiente: suelo 4→6, muros 4→6, plaza 3→6,5; después se corrigieron sillería, revoco, pilares y empedrado, sin nueva nota.

## Dónde se corrige

| Archivo | Qué | Después |
|---|---|---|
| `datos/edificios.json` | Iglesias, convento, consistorio, casas de piedra, soportales, pozos, fuente, molino | `villa.py` y `campo.py` |
| `datos/subsuelo.json` | Túneles, bocas, bodegas, qué guardan y dónde está el grano | nada |
| `datos/calles_paso.json` | Las calles nuevas, por puntos de paso | `calles_paso.py`, `villa.py` |
| `datos/calles.json` | Las calles de la llegada y las iglesias | `villa.py` |
| `datos/campo.json` | Cultivos, caminos, arroyos | `campo.py` |
| `datos/vecinos.json` | Los diez vecinos: casa, horas, paso, ropa y saludo | nada |
| `datos/vida.json` | Gente y animales del camino | nada |
| `datos/censo.json` | Cuántas familias y personas, y cuántas de cada oficio | nada |
| `datos/interiores.json` | El mesón por dentro: tabiques, muebles, luces y huéspedes | nada |
| `sim/plantillas.ts` | El reparto de las demás casas, según el oficio | nada |
| `datos/corrales.json` | Dónde hay corral y con qué ganado | nada |

## Capturas y vídeo

En `capturas/`, fuera de git: `horas/` (tres sitios a siete horas) y `llegada.mp4` (la llegada entera, con sonido). Se rehacen con `SOLO=horas node herramientas/medir.ts fotos capturas/horas calidad=ultra` y `node herramientas/medir.ts video capturas calidad=ultra`.

El trozo: `capturas/tramo/` (seis cámaras a tres horas, por punto; `comparacion/` pone antes y ahora juntos). Se rehacen con `SOLO=tramo node herramientas/medir.ts fotos <carpeta> calidad=ultra`.

## Medidas

**Trozo a calidad final,** 27 de diciembre, 9:48 en junio de 1812. Las dos versiones medidas seguidas en el Chrome de Windows; ese día el portátil daba cerca de la mitad de fps que en la tabla de abajo, así que solo se comparan entre sí. Entre paréntesis, el peor 1 %, que varía mucho de una pasada a otra.

| Sitio | Alta, antes | Alta, ahora | Ultra, antes | Ultra, ahora |
|---|---|---|---|---|
| Salida | 136 (83) | 118 (73) | 122-140 (68-112) | 87-109 (43-88) |
| Entrada | 136 (99) | 108 (84) | 113-116 (78-85) | 84-96 (42-76) |
| Calle | 121 (93) | 107 (85) | 101-104 (55-84) | 88-117 (55-77) |

Radeon integrada en Ligera: 31-36 ahora y 31-35 antes. Peso: 14,8 MB antes y 33,6 ahora; en un móvil, o abriendo con `?calidad=ligera`, no se bajan los archivos nuevos; si el portátil baja solo a Ligera, sí. El Chromium de Playwright en WSL dibuja por software: sus fps no valen y no se usan.

Chrome sin ventana, 1902 × 984, fps medios en cinco sitios:

| Gráfica | 1A | 1B-0 | 1B | Con el acabado | Con gente y animales | Nivel |
|---|---|---|---|---|---|---|
| RTX 5070 Ti de portátil | 510-730 | 380-430 | 325-365 | 240-295 | **445-541** | alta |
| Radeon 610M integrada | 87-97 | 39-57 | 47-55 | 31-40 | **45-53** | ligera |

Con las calles llenas (martes de mercado, 9:48): RTX 217-330 en alta y 154-232 en ultra; integrada 40-48 en ligera. El procesador tarda 3-6 ms por cuadro en este equipo; en un móvil será más y falta medirlo.

### Interiores, calle y plaza (27 de diciembre)

Junio de 1812, a las 9.48. Entre paréntesis, el peor 1 %. Medido con el equipo ocupado por otros programas (12 procesos de cálculo), así que con el equipo libre debería ir igual o mejor. Antes y después se midieron alternados, dos veces.

| Sitio | Ultra, antes de abrir casas | Ultra, ahora | Alta, ahora | Integrada, Ligera |
|---|---|---|---|---|
| Entrada | 97-105 (44-45) | 99-101 (47-51) | 146-148 (66-72) | 32 (15) |
| Calle | 98-114 (49-50) | 96-105 (43-49) | 131-133 (52-64) | 29-31 (10-13) |
| Plaza | 109-129 (54-65) | 111-122 (48-54) | 146-151 (84-97) | 33 (11) |
| Dentro del mesón | | 87-91 (39-65) | 99-103 (44-63) | 23-25 (12-18) |
| Dentro de una casa | | 105-106 (69-79) | 112-116 (60-82) | 27-30 (21) |

El juego entero sigue en 34 MB: los interiores se construyen al acercarse.

### WebGL frente a WebGPU

Milisegundos por cuadro (menos es mejor). Misma escena, materiales corrientes de Three.js 0.188, Chrome:

| Gráfica | Sitio | WebGL 2 | WebGPU |
|---|---|---|---|
| RTX 5070 Ti, 1902 × 984 | campo | 1,8-2,0 | 2,0 |
| RTX 5070 Ti | calle | 1,9-2,0 | 1,6-1,7 |
| Radeon 610M, misma ventana, escena ligera | campo | 18,9 | 31,2-31,4 |
| Radeon 610M | calle | 11,5 | 17,4 |

Primeros cuadros: 0,2-0,6 s en WebGL y 0,9-1,7 s en WebGPU. No se ha comparado en ningún móvil. Se repite con `vite build --mode banco` y `medir.ts banco`.

### Niveles de calidad

Fps en los mismos cinco sitios:

| Gráfica | Ligera | Media | Alta | Ultra | Elige sola |
|---|---|---|---|---|---|
| RTX 5070 Ti | | | 407-477 | 271-336 | ultra |
| Radeon 610M | 36-43 | 26-30 | | | ligera |

- Ultra dibuja hasta 7,8 M de triángulos. En las calles casi no se distingue de Alta; en el campo hay mies más lejos y sombras hasta 85 m.
- Descarga: todo ocupa 14,7 MB sin comprimir, por debajo de los 40. Ultra no descarga nada más.

### Otras

- En la integrada el freno son los píxeles: a media resolución baja de 24 a 14 ms por cuadro. Después, las sombras. El nivel ligero dibuja como mucho 1,1 millones de píxeles.
- `herramientas/medir.ts`: `fps`, `fotos`, `piezas` y `freno`. Cambios de fotos con `SOLO=tercera`, `animales` o `villa`.
- La subida última viene de dibujar cada persona y animal de una vez, pero parte puede deberse al estado del portátil: una hora antes, con la gente y sin los animales, dio 284-416 y 31-46. Peor 1 %: 185-286 en la RTX y 24-28 en la integrada.
- Cascos (`SOLO=equidos`): al paso, ni flotan ni se hunden más de 1,5 cm; resbalan unos 0,2 m/s, y al trote 0,4.
- Con los diez vecinos no cambia: 431-531 en la RTX; en la integrada, 26-48 frente a 26-48 de la versión anterior medida justo antes. Calcular las rutinas cuesta 0,008 ms por cuadro.
- Descarga: la gente añade 2,3 MB y los animales 1,6 a los 6,4 (alta) y 4,2 (ligera) de antes.

## Lo que no se ha comprobado

- El mando y la pantalla táctil: están programados, pero no se han probado con un mando ni con un móvil de verdad.
- Los sonidos: nadie los ha escuchado.
- Ningún otro ordenador ni móvil.

## Pendiente

- **Interiores, revisión:** un revisor independiente dio un 4,5 al conjunto (luz 5, muros 5, muebles 4, gente 3). Después se corrigieron las rayas de los muros, ventanas, sombras, juntas, vetas, cacharros y salas vacías; no hay nota nueva. Queda la gente: pelo liso como un casco (caras rehechas después, sin nota nueva), manos abiertas y ropa con bordes rotos.
- **Interiores:** no hay sonido propio (lumbre, telar), la gente no se mueve por la casa y nadie duerme en las camas: de noche no se dibuja a quien duerme.
- Las hojas de la viña, de cerca, son láminas verdes sin dibujo.
- Vecinos: faltan los desvíos por lluvia y luto, y que hablen entre ellos y conmigo (paso 3). La campana suena sola, no la toca el sacristán. El pregón no tiene voz ni texto.
- Resto del paso 2: medición en un móvil.
- «Dejar pasar una hora» (T) es provisional: dormir y saltar días llegan con la simulación.
- Fotos antiguas: 16 en `imagenes/`, fuera de git. Para publicarlas hace falta permiso.
- Licencia del LiDAR y condiciones del Catastro antes de publicar: CREDITOS.md.
- Sin `libasound2` en este Linux, la prueba de teclado necesita una copia temporal.

## Tirones (27 de diciembre de 2026)
Se miden andando de seguido desde el camino hasta la plaza: `node herramientas/medir.ts andar "calidad=ultra&momento=1808-mayo"` (`TECLA=1` prueba además la T; `VEL`, metros por segundo; `LIMITE`, segundos).

| Ultra, RTX | Antes | Ahora |
|---|---|---|
| Peor cuadro al entrar en la villa | 1,8-2,4 s | 36 ms |
| Tecla T, primera vez | 9,2 s | 0,4 s, bajo el fundido |
| Media del recorrido | 90 fps | 91-94 fps |
| Carga con el navegador recién estrenado | 18 s | 19-21 s |

- **Causas:** sombreadores de interiores y de la otra luz que se preparaban al aparecer; máscaras del suelo subidas a la gráfica en marcha; todos los árboles reenviados cada ocho metros; casas montadas de una vez.
- **Aviso:** un Chrome del medidor se quedó abierto y ocupó la gráfica al 99 % desde las 17:56 de ese día. Las medidas de fps posteriores a esa hora no valen. Ahora un vigilante lo cierra siempre.
- **Pendiente:** la carga, 16 de esos 19 segundos no son de sombreadores.

## Modo libre: fases 1 a 3 hechas

- **Fase 1, un solo modo.** Época, día o noche, Entrar. La historia queda apagada, tras `?historia=1`. Versión anterior: etiqueta `antes-modo-libre`.
- **Fase 2, rendimiento.** Sombras fijas guardadas, menos dibujos, terreno e interiores por partes y sombreadores listos en la carga. En Ultra (RTX, equipo ocupado), antes y después, con el peor momento entre paréntesis: entrada 82 (49) y 102 (27); calle 78 (46) y 106 (42); plaza 81 (66) y 118 (68). En la integrada no hay mejora demostrada: 28-32 fps, con un ruido de ±30 %. No se hizo el escalado temporal: bajar la resolución a la mitad casi no gana nada, porque el límite es el procesador.
- **Fase 3, animales.** Vacas, ovejas, carneros y gallinas con modelo, tres niveles de detalle y movimiento en el sombreador (`mundo/ganado.ts`): andan, pastan, rumian echadas y picotean. Se rehacen con `herramientas/ganado/` (`preparar.py`, `hornea.sh`, `niveles.ts`). Crin del caballo por hebras. Fotos: `SOLO=ganado node herramientas/medir.ts fotos <carpeta>`.

- **Fase 4, prueba de luz en la plaza: hecha, a falta de tu visto bueno.** Luz rebotada calculada con el propio juego, no con Blender: `mundo/hornea.ts` dibuja lo que se ve desde cada punto de una rejilla de 2 m y cuatro alturas, y `mundo/rebote.ts` la aplica a casas, suelo, gente y animales. Dos archivos de 0,2 MB en `publico/luz/`. Solo Alta y Ultra, y solo 100 x 100 m. Se rehace con `CAJA=610,470,710,570 NOMBRE=plaza-dia node herramientas/medir.ts hornea publico/luz "calidad=ultra&momento=1808-mayo"` (de noche, `NOCHE=1` y `plaza-noche`), unos dos minutos y medio cada una. Hay que rehacerla si cambian las casas o el sol. En junio de 1812 se usa la misma, calculada con el sol de mayo. No cuesta fps: 65-67 con y sin ella, alternando y con el equipo cargado. La luna ya no alumbra naranja.
- **Falta de la fase 4:** extender la luz, materiales, pelo y barbas, cara de la niña, color y revisión independiente.
- Capturas en `capturas/libre/`: `antes`, `ahora` y `luz-plaza` (a, sin; b, con).

## 3C, trato: terminado, a falta de tu prueba

- **Gente:** tercera vuelta (`capturas/gente/3-final`). Notas del revisor: 3,5 y 4; la tercera no tiene nota.
- **Reglas, sin pantalla:** `sim/trato.ts` (recuerdos, noticias, encargos, compras, saltos) y `sim/partida.ts`. **Pantalla:** `mundo/charla.ts`. **Lluvia y nubes:** `mundo/tiempo.ts` y `Luz.nublar`.
- **Textos y precios:** `datos/dialogos.json` (40 vecinos) y `datos/trato.json`. Voces: `publico/voces/LEEME.txt`.
- **Paseo:** desde el inicio, o con `?momento=1808-mayo&paseo=1&hora=9.5&tiempo=lluvia`.
- **Prueba de juego con teclas:** `node herramientas/jugar.ts <carpeta> partida|viaje|guarda|paseo|tactil`. Dibuja por software: no vale para fps.
- **Peso:** 38 MB (34 antes de rehacer la gente).

Fps de media, y entre paréntesis los peores momentos, en mayo de 1808 a las 9:48, con mercado y con el equipo cargado:

| Sitio | Ultra, antes de rehacer la gente | Ultra, ahora | Alta, ahora | Integrada en Ligera, antes | Ahora |
|---|---|---|---|---|---|
| Entrada | 101 (51) | 100 (50) | 143 (70) | 33 (16) | 30 (16) |
| Calle | 106 (47) | 100 (41) | 133 (52) | 41 (14) | 39 (13) |
| Plaza | 119 (41) | 116 (75) | 148 (63) | 29 (15) | 29 (11) |
| Mesón | 97 (65) | 88 (56) | 104 (72) | 28 (21) | 25 (19) |
| Casa | 108 (77) | 104 (73) | 127 (96) | 29 (20) | 27 (20) |

Falta: el suelo no se moja con la lluvia; la lluvia solo existe en el paseo; no se ha oído el sonido; sin probar en móvil real.

## Paso 4, soldados y animales: terminado, a falta de tu prueba

- **Tropa:** quién hay, dónde y cuándo, en `datos/tropa.json`; `sim/tropa.ts`. Con cuerpo hasta 125 m del jugador; más lejos, figuras sencillas (`mundo/ejercito.ts`).
- **El alto:** `sim/alto.ts`; frases y precios en `datos/guerra.json`. La primera vez solo miran. Después depende de lo que se haga.
- **Después de la requisa:** campamento, recibo, interceder, jornal, préstamo, compra, fiado, animal suelto y carro abandonado.
- **El pueblo con tropa:** la gente se mete en casa al pasar la columna, solo abre la taberna y no hay mercado. `sim/multitud.ts`, `sim/interiores.ts`.
- **Lejos:** humo de Castrillo, fuego del Guareña (19 de julio), polvo de las marchas y cañones, en su dirección.
- **Animales con dueño:** 41, más 17 perros. `datos/animales.json`, `sim/manada.ts`, `mundo/cabana.ts`. **Carros de vecinos:** 5 en marcha y 6 parados, `datos/trafico.json`, `sim/trafico.ts`.
- **Prueba de juego:** `node herramientas/jugar.ts <carpeta> soldados|campamento|animales`. Fotos: `SOLO=tropa` o `SOLO=reses`, y `QUE='^a1'` para elegir.
- **Paseo:** sin tropa.

Fps de media (peores momentos), con otros programas usando el equipo. Mayo de 1808, 9:48; la tropa, en junio de 1812. Donde pone «no vale», otro programa ocupaba la gráfica. Peso: 40 MB (38 antes).

| Sitio | Ultra, antes | Ultra, ahora | Alta, antes | Alta, ahora | Integrada en Ligera, antes | Ahora |
|---|---|---|---|---|---|---|
| Entrada | 101 (65) | 97 (47) | 132 (79) | 114 (71) | 31 (16) | 29 (14) |
| Calle | no vale | 87 (67) | 115 (79) | 102 (52) | 47 (10) | 37 (10) |
| Plaza | 105 (62) | 96 (60) | 116 (49) | 120 (57) | 32 (10) | 30 (13) |
| Mesón | 78 (38) | 79 (63) | no vale | 96 (69) | | |
| Columna de 150 soldados | | 98 (30) | | 127 (40) | | 30 (17) |
| Campamento | | 109 (43) | | 142 (62) | | 32 (22) |

## Paso 5, barrio de Santa María: terminado, a falta de tu prueba

- **La iglesia se abre** de 6 de la mañana a 8 y media de la tarde. Datos en `datos/interiores.json` (`santa-maria`), dibujo en `mundo/templo.ts`, luz y recorte en cruz en `mundo/lumbre.ts`. El sol entra de verdad por las ventanas del sur y de poniente.
- **Misa:** el domingo caben 84 personas dibujadas: ellas en las esteras, ellos de pie. Entre semana, quien vaya a rezar. `congrega()` en `sim/interiores.ts`.
- **Campana y torre:** con E, junto a la soga y junto a la puerta de la torre. Siete toques seguidos son rebato, y Anselmo y Lucas lo recuerdan.
- **Suelo de la plaza:** tercera caja de suelo fino, 178 × 132 m. Se pinta con `node herramientas/tramo/plano_calle.ts x.bin templo` y `calle.py x.bin publico/tramo carpeta templo`. La hierba de la caja es la pintada.
- **Fallo corregido, del paso 4:** en mayo de 1808 un carro parado tapaba la puerta de San Juan y el juego se paraba el domingo. Ahora ningún carro se arrima a una puerta, y hay una prueba.
- **Pruebas:** `node herramientas/jugar.ts <carpeta> templo`. Fotos: `SOLO=templo` y `SOLO=barrio`.

Fps de media (peores momentos), 27 de diciembre, medidos seguidos en el mismo equipo. «Antes» es el paso 4. Descarga: 43 MB (40 antes).

| Sitio | Ultra, antes | Ultra, ahora | Alta, antes | Alta, ahora | Integrada en Ligera, antes | Ahora |
|---|---|---|---|---|---|---|
| Entrada | 99 (52) | 99 (47) | 143 (75) | 143 (63) | 30 (18) | 31 (17) |
| Calle | 103 (51) | 98 (45) | 133 (69) | 127 (68) | 39 (13) | 38 (13) |
| Plaza | 118 (70) | 116 (47) | 139 (97) | 139 (83) | 27 (14) | 29 (10) |
| Columna de 150 soldados | 120 (38) | 108 (33) | 177 (72) | 142 (40) | | |
| Campamento | 144 (90) | 148 (83) | 191 (145) | 167 (106) | | |
| Plaza de Santa María | | 145 (60) | | 208 (94) | | 48 (40) |
| Misa, 84 personas | | 117 (55) | | 149 (64) | | 35 (10) |

## Caras y soldados: rehechos, a falta de tu prueba

- `herramientas/gente/vestir.py <mh> gente|tropa|pieles`. Necesita, en la carpeta de MakeHuman, `rasgos/` y `piel/` (CREDITOS.md).
- **Flojo:** el pelo sigue siendo de mechones gruesos, las barbas cerradas se ven a pegotes de cerca y las caras no se mueven al hablar.
- Capturas: `capturas/caras-soldados/{antes,ahora}` y `capturas/santa-maria/{antes,ahora}`.

## Luz en toda la villa, barrios, caballos, ganado y choques: terminado, a falta de tu prueba

27 de diciembre de 2026. Plan en `PLAN.md`.

- **Luz rebotada** en toda la villa, de día y de noche: `publico/luz/villa-dia.gzb` y `villa-noche.gzb` (1,3 MB cada una). Solo Alta y Ultra. Si cambia la forma de los edificios hay que volver a calcularla: `herramientas/medir.ts hornea`.
- **Barrios:** arroyo y molino, San Juan, convento, ermitas y hospitales, eras, palomar. `mundo/barrios.ts`, `arroyo.ts`, `sanjuan.ts`, `sim/agua.ts`.
- **Caballo Akhal-Teke entero**, con su trote y su galope; el paso es propio. Cola de pelo, estribos, riendas y arreos nuevos. `mundo/equido.ts`.
- **Ganado:** `sim/pastoreo.ts`, `datos/rebanos.json`. **Choques:** `sim/choques.ts`. **Velocidades:** `datos/ritmo.json`.
- **Revisión independiente, dos vueltas:** villa de día 6 y 6,5; de noche 4,5 y 6,5. Caballo quieto 7 y 7,5; paso 6,5 y 7; trote 7,5 y 7,5; galope 7 y 7; jinete y arreos 4,5 y 5,5; mula 5 y 5,5. Lo corregido después de la segunda vuelta no tiene nota.
- **Medidas** (RTX, Ultra): entrada 93, calle 91, plaza 107 fps; recorrido hasta la plaza, 101 de media, peor cuadro 55 ms (dos pasan de 50). Integrada, Ligera: 26, 21 y 24, igual que la versión anterior medida a la vez (27, 21 y 25); no llega a la meta de 28-32. Peso: 51 MB. Carga: 26 s en este equipo; los sombreadores de la otra luz se rematan antes de entrar, porque hacerlo después daba un tirón de 0,1 s.
- **Queda flojo** (parte, corregido después: ver el pulido de cerca)**:** santos sin cara en San Juan, bandas oscuras en el hombro del caballo, cola rígida al galope, mancha oscura en el suelo delante de la ermita de las Angustias. Falta el modelo de cerdo.
- **Pruebas:** 86, más seis recorridos en navegador (`libre-1808`, `libre-1812`, `animales`, `templo`, `tactil`, `pastoreo`). Los recorridos y `teclado` necesitan `LD_LIBRARY_PATH` con libasound. Capturas en `capturas/villa/`: `3-dia`, `3-noche`, `caballo-3`.

## Pulido de cerca: ropa, hierba, orillas y arreos (27 de diciembre de 2026), a falta de tu prueba

- **Ropa:** trama del tejido y pliegues en el sombreador (`mundo/gente.ts`, `tela`); chaleco, pañuelo y mantón ceñidos en la sisa y la boca de la manga, y pelo bajo el pañuelo (`herramientas/gente/vestir.py`).
- **Hierba:** la flora fina (`mundo/flora.ts`) cubre ya todo el campo en Alta y Ultra; antes, solo el camino y la villa. `mundo/vegetacion.ts` se queda para Ligera y Media, y en todas para viñas y gavillas. En mayo tira a verde.
- **Orillas:** tierra fotografiada con relieve, juncos finos y curvos, agua con menos destellos (`mundo/arroyo.ts`). Sábanas del lavadero posadas en el suelo.
- **Arreos:** collera rellena, horcate de madera, correas planas en la cabezada; el labio de la mula ya no parece una boca abierta (`mundo/equido.ts`).
- **Medidas** (RTX, Ultra): camino 142 fps (antes, 200), entrada 105, calle 94; trayecto, 107 de media, peor cuadro 74 ms (dos pasan de 50). Integrada, Ligera: 26, 20 y 24. Peso: 51 MB.
- **Pruebas:** 86 y los seis recorridos. Tres navegadores a la vez ahogan las capturas: de dos en dos.
- **Queda flojo:** mancha oscura del suelo ante las Angustias, santos sin cara. Capturas en `capturas/villa/4-pulido`.

## Caballo, cerdo y carga (28 de diciembre de 2026), a falta de tu prueba

- **Caballo:** sin las bandas oscuras del hombro (estaban pintadas en la textura: `herramientas/animales/hombro.py`). La cola se abre, ondea y se vence al trotar y al galopar (`mundo/equido.ts`).
- **Cerdo:** modelo nuevo (CREDITOS.md), con capa oscura; anda, hoza y se echa. Se prepara con `herramientas/ganado/preparar.py` y `niveles.ts`; no se hornea.
- **Carga** (RTX, Ultra, misma medida): de 26,7 a 11,9 s. Primera visita en automático: 14 s. Integrada en Ligera: de 9 a 7 s.
  - `R.shadowMap.type` debe ser `PCFShadowMap`: con `PCFSoft`, Three lo cambia en el primer dibujo y se tiran todos los sombreadores preparados.
  - No se dibuja nada hasta que `calienta` acaba. El farol del carro cuenta siempre como luz (apagado de día): un solo juego de sombreadores, 106 en vez de 232. En Ligera, no.
  - Las descargas se piden todas al empezar (`pedido`, en `mundo/principal.ts`). La villa se levanta sobre memoria reservada (`Malla`) y el reparto de vecinos es el doble de rápido, con el mismo resultado exacto.
  - La calidad automática recuerda lo medido (`calidad-medida`), salvo que cambie la gráfica. En la RTX elige Alta, como antes.
  - Para ver en qué se va el tiempo: `CARGA=1 node herramientas/medir.ts andar "calidad=ultra"`.
- **Medidas** (RTX, Ultra): entrada 102 fps, plaza 108; trayecto, 106 de media, peor cuadro 63 ms (dos pasan de 50). Peso: 52 MB.
- **Pruebas:** 86 y siete recorridos; el nuevo es `calidad`.
- **Queda flojo:** mancha oscura del suelo ante las Angustias, santos sin cara, agua a manchas de noche, cabras sencillas. Capturas en `capturas/villa/5-caballo-cerdo`.

## Cabra, santos, suelo, agua y calidad Ligera (28 de diciembre de 2026), a falta de tu prueba
- **Cabra:** modelo nuevo (CREDITOS.md), cinco capas; anda, pasta y se echa. `herramientas/ganado/preparar.py` y `niveles.ts`.
- **Santos:** cara, manos, túnica y manto con pliegues. Las cabezas, las manos y el Cristo salen de `herramientas/gente/tallas.py`; la ropa, de `mundo/tallas.ts`. Qué santo va en cada hueco es INV salvo lo que diga HISTORIA.md; se cambia en `mundo/templo.ts` y `mundo/sanjuan.ts`.
- **Mancha ante las Angustias:** el terreno oscurecía el suelo como si aún hubiera mies donde se había despejado. Corregido en `mundo/terreno.ts`.
- **Agua:** refleja el cielo del momento y ya no brilla a manchas de noche (`mundo/arroyo.ts`).
- **Ligera:** 0,8 megapíxeles en vez de 1,1 y gente más sencilla a partir de 9-14 m (`mundo/calidad.ts`).
- **Medidas, integrada en Ligera (dos veces):** entrada 26 y 26 fps, calle 23 y 23, plaza 33 y 27. Alternando con la versión anterior: calle 24-25 antes y 27 después, plaza 22-23 antes y 27-28 después. La meta de 28-32 solo se roza en la plaza.
- **Medidas, RTX en Ultra:** entrada 111, calle 98, plaza 107. Trayecto a la plaza: 95 de media, peor cuadro 49 ms. Carga, 11 s. Peso, 52 MB.
- **Queda flojo:** hojas de la viña, Ligera en la entrada y la calle. Sin revisión independiente. Capturas en `capturas/villa/6-cabra-santos`.

## Plano, caballo, tiros, bodegas, matadero y más vida (28 de diciembre de 2026), a falta de tu prueba
- **Plano:** tecla M. Sitios con filtro, «Guíame» e «Ir allí»; plano pequeño en la esquina. `mundo/plano.ts`, `sim/lugares.ts`.
- **Caballo:** lomo, grupa, pecho y cascos articulados; paso nuevo, giros, arranques y frenadas. `mundo/equido.ts`, `herramientas/animales/`.
- **Tiros:** galera y carro de bagaje con caballo de tiro, carretas de bueyes. `mundo/tiros.ts`, `datos/trafico.json`.
- **Bodegas:** la del Infierno, cubas tumbadas, género escondido en 1812, dos pasadizos a casas. `datos/subsuelo.json`.
- **Matadero y dos posadas:** `datos/interiores.json`. Las posadas no tienen patio abierto: los interiores siempre llevan techo.
- **Mesas:** 16 en 1808 y 7 en 1812. `sim/mesas.ts`; mozas, viajero, res, carne y guitarra, en `sim/ambiente.ts`.
- **Medidas, RTX en Ultra (1808):** entrada 102, calle 96, plaza 100. Paseo por la villa: 88-90 de media, peor cuadro 34 ms (antes, 170). Integrada en Ligera: calle 28, plaza 26. Peso, 53 MB.
- **Tirones:** abrir el plano, 47 ms; cerrarlo, 109-119; entrar en mesón, posadas y matadero, 26 como mucho; salir de la posada de la Derecha, 59 una vez. Se repite con `CRUZA=1 VSYNC=1 node herramientas/medir.ts bajar "calidad=ultra"`.
- **Pruebas:** 107 y trece recorridos.
- **Revisión independiente:** una vuelta para caballo y tiros, otra para la vida en la calle. Corregido: carretilla, jarras, cesta, ronzal, platos, pieles, color de la loza, mesas que cortaban el paso a los vecinos con nombre. **Sin corregir:** ropa y pelo que se rompen a media distancia (solo se ha alejado el cambio de detalle de 22 a 30 m), vestuario repetido, soldados que comen con mochila y chacó, canales del matadero sencillas.
- **Queda flojo en el caballo:** los cascos resbalan algo al girar (0,2-0,4 m/s) y al galope (0,5-1); cuello al galope y postura al frenar.

## Ropa, perros, gatos y repaso final (28 de diciembre de 2026)

- **Ropa:** se quita la malla tapada y cada prenda se simplifica por separado, así que ya no se rompe de lejos (`herramientas/gente/vestir.py`, `simplifica.ts`). Trajes nuevos: `chaqueta`, `labrador`, `manta` y `mantona`. Los colores de cada prenda varían con la persona (`VARIA`, en `mundo/gente.ts`). Los soldados sentados se quitan chacó y mochila.
- **Perros y gatos:** dibujo y posturas en `mundo/jauria.ts`; qué hacen, en `sim/compania.ts`; dónde están, en `datos/animales.json`. Cuatro razas de perro y 26 gatos en 1808 (13 en 1812), más cuatro junto a los hogares. Los modelos se preparan con `herramientas/jauria/preparar.py`.
- **Con F:** el perro te sigue; el gato ronronea.
- **Plano:** mientras está abierto no se dibuja la escena; antes, al cerrarlo, el navegador se paraba unos 100 ms.
- **Repaso con cinco probadores** que solo probaban (menú y plano, táctil y mando, carro y animales, casas y bodegas, gente y tropa). Corregido:
  - Corrales: las tapias se quedaban a 90 cm de las casas y se escapaba el ganado. `herramientas/mapa/corrales.py` las cierra en `villa.json` (`remates`); hay que pasarlo después de `villa.py`.
  - Gato: articulaciones y pesos rehechos sobre la malla (`herramientas/jauria/preparar.py`).
  - Carros: miran el hueco en todo su largo y las mesas dejan libre su vía (`sim/trafico.ts`, `sim/mesas.ts`). En 1808 hay 14 mesas; antes, 16.
  - Edificios que cierran: la puerta espera a que se salga (`Interior.pasa`). Del túnel se sube a la iglesia por dentro. Las cavas del Infierno se abren después de las escaleras.
  - Guía: encuentra camino pegado a una pared, señala la puerta desde dentro y llega a la caseta.
  - 1812: con soldados en la villa salen menos vecinos (`multitud.tropa`, también en el modo libre).
  - Faldas, portales, menú en móvil, avisos y frases.
- **Medidas finales, RTX en Ultra:** 1808: entrada 93, calle 91, plaza 101 fps; 1812: 93, 91 y 103. Paseo: 100 de media, peor cuadro 27 ms. Puertas y plano, en las dos épocas: peor cuadro 33 ms. Integrada en Ligera: 35, 35 y 36. Peso: 56 MB.
- **Queda flojo:** alguna rendija en la cintura de las mujeres a un metro; en una cuesta de (884, 424) el carro no recula; sin probar misa llena en calidad alta ni un móvil de verdad.
- **Fotos:** `SOLO=trajes`, `SOLO=jauria` (posturas) y `SOLO=andan` (en su sitio).

## Casas sin ladrillo, poyetes, cubas, plumillas y fuentes (29 de diciembre de 2026), a falta de tu prueba

- **Casas:** sin ladrillo en las fachadas; la plaza y lo que da a ella, de piedra; Molinos, 20, de sillería. Las casas largas tienen puerta en cada calle y el soportal del nordeste ya tiene las suyas. En las casas que se abren, la ventana delantera y la chimenea están donde están por dentro.
- **Poyetes** en menos de la mitad de las casas, con gente sentada. **Cubas tumbadas** al fondo, **escaños**, escondidos vivos en 1812 y el Infierno con ramo y candil.
- **Plumillas:** San Juan, Santa María, casa con portal, cuadras y Carrevenialbo. Comparación en `capturas/villa/10-plumillas/comparacion.jpg` (no son los mismos encuadres).
- **Calle Arrastrabueyes:** un hombre lleva un buey a tirones hasta el matadero, en 1808.
- **`fuentes/fuentes.txt`:** todo lo usado.
- **Repaso con cinco probadores** que no tocaron nada: menú y plano, gente, animales, bodegas e interiores, calles y fachadas. Sus fallos confirmados están corregidos, salvo lo de «Queda flojo».
- **La E con un animal del ronzal** monta si se le mira más a él que a la persona de al lado.

| | Antes | Ahora |
|---|---|---|
| RTX, Ultra, 1808: entrada, calle, plaza | 93, 91, 101 | 100, 97, 104 |
| RTX, Ultra, 1812 | 93, 91, 103 | 97, 96, 107 |
| Integrada, Ligera, 1808 | 35, 35, 36 | 41, 41, 41 |
| Peso | 56 MB | 56 MB |

Tirones: ninguno de más de 50 ms al andar, cruzar puertas, usar el plano o bajar a las bodegas. El medidor marca uno de 74 ms en el primer cuadro, al teletransportarse a la salida; no es del recorrido. Pasan 129 pruebas, la de teclado y 20 recorridos (`herramientas/jugar.ts`).

### Repaso de lo flojo (29 de diciembre de 2026)

- **Ventanas:** cada una se abre solo donde la pared da de verdad a calle o corral, y coincide por dentro y por fuera (`fuera` y `abre2` en `sim/interiores.ts`). Unas 90 casas tienen ventana en el cuarto de atrás; las demás, un candil. También en mesón, posadas, molino y matadero.
- **Casas que se abren:** de 178 cerradas a 61. Se entra por la puerta que tiene casa detrás, se corre la puerta por la fachada si hace falta y se admiten viviendas más pequeñas (`sim/hueco.ts`, `sim/puertas.ts`, `sim/censo.ts`).
- **Misa del domingo:** se entra y se sale en tres filas (`colas` en `sim/multitud.ts`). Parejas encimadas a la puerta: de 8-11 de media a 2, y en el peor momento de 132 a 15. Con prueba propia.
- **Tejadillo de Santa María:** postes de una pieza; fuera los trozos de tapia sueltos. **Carrevenialbo:** 22 árboles y matas más. **Volumen:** en Ajustes, y se recuerda.
- **Medidas:** RTX en Ultra, 1808: 99, 97, 105; 1812: 98, 98, 108. Peso: 56 MB. Integrada en Ligera: 28-34, con el portátil cargado; la versión anterior, medida a la vez, da lo mismo (31-35 las dos). Los 41 de la tabla no se han podido repetir. Tirones: ninguno de más de 50 ms al cruzar puertas; al andar, solo el del teletransporte del medidor (87-97 ms). Pasan 130 pruebas, la de teclado y 20 recorridos.

**Queda flojo:** 61 casas habitadas siguen cerradas porque no cabe una vivienda; algún roce entre quienes entran y salen a la vez de misa; sin probar en un móvil de verdad.

## Andar, tiendas y posadas (30 de diciembre de 2026). Parada: a la espera de tu prueba

- **Andar y gestos:** talón, planta y punta; la zancada depende de la velocidad. En un corro habla uno y los demás escuchan; vender e hilar tienen pausas (`sim/ademanes.ts`, `mundo/figuras.ts`).
- **Tiendas:** tabla pintada y género a la puerta. Tres abacerías, carnicería, panadería y botica venden en el mostrador; en 1812 falta género. Zurrón con la tecla I (`sim/escaparate.ts`, `mundo/tiendas.ts`, `sim/zurron.ts`).
- **Mesón, posadas y tabernas:** se pide, alguien lo trae y se come o se bebe a la vista. Se puede convidar y dormir. Cada mesa de la calle guarda un sitio para quien juega (`sim/servicio.ts`, `mundo/charla.ts`).
- **Medidas:** RTX en Ultra, 1808: 100, 99, 105; 1812: 99, 98, 108. Integrada en Ligera: 37, igual que la versión anterior medida a la vez. Peso: 56 MB.
- **Tirones:** al andar por la villa, de 2 a 4 cuadros de más de 50 ms (máximo, 82) entre unos 5.000, casi todos justo tras el salto a la salida. La versión anterior da 4 y 76. Al entrar y salir de las seis tiendas, del mesón, de las posadas y del matadero, ninguno pasa de 50 ms (máximo, 45).
- **Comprobado:** 140 pruebas, la de teclado y 28 recorridos.

- **Corregido tras tu prueba:** al beber o comer se ve el brazo. En primera persona no se dibujaba, ni en tercera con la cámara pegada a la pared; desde atrás, el codo se metía por la espalda (`mundo/arriero.ts`, `mundo/figuras.ts`, `porOjos` en `mundo/principal.ts`). Los recorridos de posada lo comprueban en las dos vistas.

**Queda flojo:** el zurrón no se guarda entre visitas; las tiendas cierran de noche; la tabla de la segunda abacería se ve pequeña y de canto.

## Junio de 1800: miñón, bandolero y miliciano (30 de diciembre de 2026), a falta de tu prueba

- **Época:** en el menú, con aviso de edad y personaje. Campo de junio, sin tropa (`campo.guerra`). Vecinos con miedo; de noche, menos gente y puertas cerradas.
- **Combate** (`sim/combate.ts`, `mundo/armas.ts`): botón derecho apunta, izquierdo dispara y de cerca golpea; C cambia de arma. Botones propios en táctil. Un tiro y a recargar. Los contrarios se cubren, recargan, huyen o se rinden. No se puede herir a un vecino ni tirar con niños cerca.
- **Historia** (`sim/mision.ts`, frases en `datos/mision1800.json`, pantalla en `mundo/ocho.ts`): cuatro escenas el miñón y cinco los otros dos. Se guarda al empezar cada una; si caes, se repite. Amézaga cae siempre y no se sabe quién tira. El Periquillo y el Chafandín siempre escapan.
- **Finales:** uno el miñón, dos el bandolero, tres el miliciano. Todos acaban con la nota de lo que pasó de verdad.
- **Dinero:** solo en 1800. Tiendas y posadas cobran.
- **Trajes:** `vestir.py … bandas`. Se descargan solo en 1800.
- **Fuentes:** `HISTORIA.md`, apartado 19.
- **Dónde se corrige:** pagos, precios y frases, en `datos/mision1800.json`; alcance y recarga de cada arma, en `ARMAS`; sitios de cada escena, en `sim/mision.ts`.
- **Medidas** (30 de diciembre, con otro programa ocupando el procesador, así que son bajas): Ultra en 1800, 99, 90 y 89 fps en entrada, calle y plaza; en plena emboscada, 96, con el peor cuadro en 33 ms. Lado a lado con la versión anterior en 1808: calle, 89-90 frente a 85-89; integrada en Ligera, 24 frente a 24-25. En 1800 se bajan 2,1 MB de trajes en lugar de los 2,6 de la tropa.
- **Duración:** un jugador automático que corre y no se pierde tarda unos 12 minutos con el miñón y entre 4 y 7 con los otros dos. Una persona tardará más, pero es difícil que llegue a los 30-45 del plan. Sin medir con personas.

## 1800 por libre, y arreglos de la historia (30 de diciembre de 2026), a falta de tu prueba

- **Modo libre** (`sim/libre1800.ts`; en el menú, «Modo: Libre, sin misiones»; en la dirección, `libre=1`). Sin escenas ni final. Día y noche, cama y plano, como en 1808. Se guardan el dinero y el botín.
- **Delitos:** robar en la calle, en casas y en tiendas; tirar; herir a un miñón. Cuentan si alguien los ve, o cuando la víctima da parte. Delante de un vecino se tira al aire: suelta la bolsa, pero no se le da. Con niños cerca, no se tira.
- **Tres grados de búsqueda:** 1, dan el alto y te prenden si te alcanzan; 2, van armados; 3, van todos. Bajo tierra se les pierde antes. Preso: cárcel, sin botín y con multa. Herido: hospital, sin botín y con media bolsa.
- **Bandolero:** el Periquillo da un soplo al día y presta dos hombres; el encubridor compra en el Infierno. **Miliciano:** siega a jornal, vende avisos en la posada o delata a la banda. **Miñón:** acude a robos que surgen por la villa y cobra por preso; si roba, a la segunda lo echan y lo buscan.
- **La fonda:** la puerta queda atrancada; ya no se puede salir a la calle en plena emboscada.
- **Dificultad:** cada caída baja la puntería de los contrarios, hasta el 40 %. Vuelve a lo normal en la escena siguiente.
- **Escenas nuevas (INV):** «El camino», para el bandolero, y «La ronda», para el miliciano. Las partidas guardadas antes se recolocan solas.
- **Duración, con el jugador automático:** miñón, 11 minutos; bandolero, de 10 a 14 (antes, de 4 a 6); miliciano, de 8 a 10 (antes, de 5 a 7).
- **Dónde se corrige:** importes en `pagos`, de `datos/mision1800.json`; cuántos vienen y cuánto tardan en dejarlo, en `CUANTOS` y `PIERDE`.
- **Medidas** (Ultra, con otro programa ocupando el procesador): andando por la villa, peor cuadro de 33 ms en 1808 y 1812 y de 35 ms en 1800; media de 81 a 85 fps. En el modo libre, de 77 a 116 fps y peor cuadro de 24 ms, también con los miñones detrás y al cambiar de día. Pasan las 169 pruebas y los 41 recorridos.
- **Burros:** los cargados son un modelo nuevo; los sueltos salen de la mula. El de origen dudoso ya no está, salvo en el historial local.
- **GitHub:** se sube con `herramientas/subir.sh "qué cambia"`, que publica el estado de `main` sin el historial local. No subir `main` directamente.
