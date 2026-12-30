# Plan

Seis pasos. Cada uno acaba con algo que puedes probar o ver, un commit, `ESTADO.md` al día y tu visto bueno. No se empieza el siguiente sin él.

## Paso 0. Documentos

`DISENO.md`, `PLAN.md`, `ESTADO.md` e `HISTORIA.md` corregida y ampliada. Sin código.

**Cerrado** el 26 de diciembre de 2026, con las respuestas del usuario.

## Paso 1. Mundo gris

Sin texturas. Se juzga una sola cosa: **si da gusto moverse**. Animales provisionales, sin comprar nada.

### 1A. El carro

1. Proyecto con Vite, TypeScript y Three.js; Node LTS con nvm.
2. Relieve de la nube LiDAR del IGN, solo puntos de suelo; el modelo de 5 m, como reserva. Relieve lejano de poco detalle.
3. Camino de llegada, plaza y unas pocas calles, en gris y con etiqueta.
4. Andar y llevar el carro, con teclado y ratón. Peso, cuestas, barro, anchura y giro.
5. Sonido de ruedas, cascos y campana, colocado en el espacio.

**Parada obligatoria:** lo pruebas. Si el carro no gusta, se arregla antes de seguir.

### 1B-0. Campo y vida en el camino

Llegada de 6 minutos, cultivos según el momento, gente y animales provisionales, y medida de fps. **Parada obligatoria:** lo pruebas antes de seguir.

### 1B. Lo demás

0. Llevar al gris lo que dice la *Corografía* (HISTORIA, apartado 13): plaza con soportales, consistorio y convento; segunda plaza; pozos; fuentes Cohahices y molino junto al camino.
1. Resto de las calles, contrastadas con el vuelo de 1956-57.
2. Caballo, ronzal, enganchar y desenganchar.
3. Carácter de los animales: cansancio, sed, susto y confianza.
4. Paso de las horas: sol, luna, noche y ritmo configurable, lento en la llegada.
5. Mando y pantalla táctil.

**Se cierra cuando**
- Recorro el camino de llegada, entro en la plaza, dejo el carro y vuelvo a caballo sin atascos ni caídas del programa.
- El carro no entra por las calles estrechas, y se entiende por qué.
- Tú lo pruebas y dices que es agradable.

## Paso 2. Prueba visual

Entrada por el camino, una calle y la plaza con acabado final.

1. **Primero, los animales:** dos o tres opciones con precio, animaciones y la cláusula de licencia que permite usarlas en una web donde el archivo puede descargarse. Tope, 150 €. Compras tú.
2. Medir WebGPU y WebGL 2 con la misma escena; elegir con datos.
3. Luz, cielo, neblina, polvo y barro; materiales y desgaste.
4. Diez vecinos con rutina completa de un día, con horarios calculados según lo que tardan en caminar.
5. Las cuatro calidades y la elección automática.
6. Primera descarga por debajo de 40 MB.
7. «Gráfica dedicada» y «ultra» se miden en este equipo: RTX 5070 Ti de portátil, 12 GB.

**Se cierra con** capturas a varias horas, un vídeo de la llegada y una tabla de fps y peso **medidos**, diciendo en qué equipo. El móvil se mide en un móvil, no simulado.

## Paso 3. El pueblo vivo

Cambio acordado el 26 de diciembre de 2026: la vida del pueblo va antes que los soldados.

### 3A. Calles vivas

1. Censo: unas 550 o 600 familias y 2.200 personas con casa, edad y oficio. Quien no se ve se calcula sin dibujarse.
2. Mucha más gente en las calles, niños incluidos, con tope según la calidad. El número se mide.
3. Oficios a la puerta de casa o del taller.
4. Mercado de los martes en la plaza.
5. Corrales con ganado, y rebaño que sale por la mañana y vuelve por la tarde.

**Se cierra cuando** la calle principal y la plaza tienen gente a cualquier hora del día, el carro sigue llegando en 5 o 6 minutos sin atropellar a nadie, y los fps se han medido. Pruebas tú.

### 3B. Puertas abiertas. Hecho, a falta de que lo pruebe el usuario

1. Mesón: portal, cocina, cuarto y cuadra, con candil y lumbre.
2. Taberna, abacería, carnicería, tahona, fragua, tejedor, sastre y botica (E-15). El sitio de cada uno, INV.
3. Unas pocas distribuciones de casa que se repiten con cambios, con la lumbre encendida y gente cocinando.

### 3C. Trato (hecho; pendiente de que lo pruebes)

1. Dejar los animales, darles agua y pienso, dormir y despertar.
2. Conversación con unos 40 vecinos, recuerdos y noticias que corren. Comprar y vender.
3. Una carga completa: aceptarla, cargarla, llevarla, que salga bien o mal, y que alguien lo recuerde.
4. Quedarse varios días en el mesón o salir de viaje (dos días como mínimo), con el salto que se corta si pasa algo importante.
5. Guardado local.
6. **Primera versión del modo paseo**, con lo que haya.

**Se cierra cuando** pasan tres días seguidos de juego, al menos dos vecinos me tratan distinto por algo que hice, un salto de varios días se corta solo ante un suceso, y el modo paseo se puede abrir desde el inicio.

### Antes de 3B: un trozo a calidad final

Hecho el 27 de diciembre de 2026, pendiente de visto bueno: 150 m de camino, la entrada y tres casas, con luz, suelo, plantas, casas, carro y animales. Decidir entonces si se extiende al resto de la villa, y cuándo.

## Paso 4. Los soldados

**Hecho, a falta de tu prueba** (27 de diciembre). Se añadieron animales con dueño que se pueden coger, perros y carros de vecinos.

En la misma calle, momento de junio de 1812.

1. Señales antes de verlos: polvo, perros, puertas que se cierran.
2. Alto, papel, registro y requisa. Evitarla, sufrirla o recuperar lo perdido.
3. Alojados en una casa; el pueblo cambia de costumbres.
4. Tropa lejana sencilla; detalle solo en la cercana.
5. Humo, polvo y resplandor en la dirección real del Guareña.
6. Conseguir otra mula y otro carro después de perderlos.

**Se cierra cuando** el encuentro sale distinto según lo que haga, sigo jugando después de perder la mula y **te resulta interesante**. Si no, se rehace antes de ampliar.

## Modo libre (decidido el 27 de diciembre de 2026; va antes que los barrios que faltan)

Un solo modo, sin historia: andar, carro, montar y coger animales, entrar en las casas, hablar. Dos épocas (mayo de 1808 y 18 de junio de 1812) y dos luces fijas (día y noche). La versión anterior está en la etiqueta de git `antes-modo-libre`.

1. **Un solo modo.** Menú corto. La partida con encargos, dinero y requisas queda apagada en `?historia=1`, sin mantenimiento.
2. **Rendimiento.** Sombras fijas guardadas, menos mies lejos, menos trabajo del procesador y, si no deja estelas, escalado temporal. Meta: Ultra a 120 fps de media y 60 en los peores momentos.
3. **Animales.** Vacas, bueyes, ovejas y gallinas de los modelos del usuario; cerdo por buscar; caballo mejorado.
4. **Imagen.** Luz rebotada precalculada. **Parada obligatoria** tras probarla en la plaza. Luego, materiales en toda la villa, pelo y barbas.

### Lo que sigue (aprobado el 27 de diciembre de 2026)

1. **Barrios que faltan,** un commit por cada uno: arroyo y molino, San Juan, convento de Santa Clara, ermita y eras, entrada de Toro y campo.
2. **Imagen de toda la villa:** luz rebotada (aprobada tras verla en la plaza), muros y suelo de la calle principal, pelo y caras, color. La luz se calcula al final, con los barrios ya cerrados.
3. **Caballos y ganado:** Akhal-Teke entero, con su trote y su galope; coger cualquier caballo sin jinete; mover ganado; más ganado fuera.
4. **Choques:** nadie atraviesa a personas, animales ni carros. Si no hay sitio, empujón y protesta.
5. **Velocidades** a pie y a caballo.
6. **Repaso de los caballos** con todo junto.

## Paso 5. Ampliar la villa

Barrio a barrio, cada uno con su commit y su visto bueno. Orden propuesto: Santa María, arroyo y molino, San Juan, convento, ermita y eras, campo y viajes. Después, los momentos de 1808 y finales de julio, y el modo paseo completado con cada barrio.

- **Santa María: hecho.** Iglesia abierta, misa, campana, torre y suelo de la plaza.

**Al final:** página de créditos y de «qué es verdad», y publicación del enlace cuando tú lo digas.

## Bodegas y túneles (aprobado el 28 de diciembre de 2026). Hecho

Viñas y bordes del trigo rehechos; tres túneles enteros y doce bodegas que se visitan con candil, otras portezuelas cerradas, vino en 1808 y grano escondido en 1812. Fuentes y etiquetas: `HISTORIA.md`, apartado 17. Pendiente: contrastarlo con los dos artículos de La Opinión de Zamora cuando el usuario los deje en la carpeta.

## Plano, caballo, tiros, bodegas, matadero y más vida (aprobado el 28 de diciembre de 2026). Hecho, a falta de tu prueba

1. Plano de la villa (M) con sitios, filtros y camino, y plano pequeño.
2. Caballo: lomo, grupa y cascos articulados, paso nuevo, giros con el cuerpo, arranques y frenadas.
3. Caballo de tiro con galera (1808) y carro francés (1812); carretas de bueyes.
4. Bodega del Infierno, cubas grandes, género escondido en 1812 y dos pasadizos a casas.
5. Matadero en Matadero con Arrastrabueyes.
6. Dos posadas, mesas en la calle, mozas y viajeros.

## Ropa, perros, gatos y repaso final (28 de diciembre de 2026). Hecho

1. Ropa sin roturas a ninguna distancia y vestuario más variado.
2. Perros con modelo, esqueleto y movimientos nuevos.
3. Gatos en calles, tapias y junto a los hogares.
4. Tirones: ninguno de más de 50 ms al andar, cruzar puertas o usar el plano.
5. Repaso final con probadores independientes que no modifican nada.

## Casas sin ladrillo, poyetes, cubas grandes, plumillas y fuentes (aprobado el 29 de diciembre de 2026). Hecho, a falta de tu prueba

1. Casas de adobe y piedra; plaza de piedra. 2. Poyetes. 3. Cubas tumbadas, escaños, escondidos e Infierno. 4. Lo que enseñan las plumillas. 5. `fuentes/fuentes.txt`. Después: el buey de la calle Arrastrabueyes y un repaso con cinco probadores. Después, arreglado lo flojo de esa lista una a una. Cifras y lo que queda flojo, en `ESTADO.md`.

## Andar, tiendas y posadas, y la misión de 1800 (aprobado). Hecho, a falta de tu prueba

**A.** Andar y gestos; tiendas y zurrón; mesón, posadas y tabernas. Parada, con visto bueno. **B.** Junio de 1800 con miñón, bandolero y miliciano: época, combate, tres personajes, trajes y fuentes. Dinero solo en 1800.

## 1800 por libre, y repaso de la historia (pedido el 30 de diciembre de 2026). Hecho, a falta de tu prueba

Modo sin misiones para los tres personajes, con delitos y persecución. Fonda cerrada, dificultad que se ajusta y una escena más para bandolero y miliciano. Detalle y cifras en `ESTADO.md`.

## Comprobaciones en todos los pasos

- Pruebas de la simulación, incluidas las etiquetas históricas de los JSON.
- Prueba automática que abre el juego en un navegador, lo recorre y mira que no haya errores.
- `CREDITOS.md` completo: ningún archivo sin licencia anotada.
- Peso de la descarga y fps, medidos y apuntados.

## Qué necesito de ti, y cuándo

| Qué | Para cuándo |
|---|---|
| Probar el carro | Al acabar 1A |
| La *Corografía* de 1802 | Entregada y leída |
| Copia del LiDAR bajada del CNIG, por la licencia (CREDITOS.md) | Antes de publicar |
| Elegir y comprar los animales | Al empezar el paso 2 |
| Cualquier plano o foto antigua de la villa | Antes de trazar las calles, si la hay |
| Fotos de muros, puertas, suelos y tejas, de frente y con luz nublada | Paso 2 |
| Un móvil y un portátil corriente donde probar | Paso 2 |
