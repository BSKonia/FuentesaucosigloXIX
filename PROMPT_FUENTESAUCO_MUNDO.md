# Fuentesaúco: mundo abierto, 1808-1813

Proyecto nuevo. Quiero un MUNDO ABIERTO en primera persona, en el navegador, para
vivir Fuentesaúco (Zamora) durante la Guerra de la Independencia. No es un juego
de gestión. Lo disfrutará la gente del pueblo desde un enlace, sin instalar nada.

## Punto de partida

- `HISTORIA.md` viene de un proyecto anterior: es la base histórica. Úsala y
  amplíala. Ignora lo que diga sobre la labradora, su casa y las cuentas.
- El código anterior está en la carpeta «fuentesauco», fuera de este repositorio: solo lectura. Mira
  si sirve algo de tiempo, clima, rutinas o rumores, y copia solo lo que encaje
  sin arrastrar la economía.
- Pendiente de corregir en `HISTORIA.md`: comprueba si Toro seguía siendo
  provincia en 1808. Una fuente la da por extinguida en 1804.

## Quién soy

Un arriero forastero que llega a la villa con su carro, una mula de tiro y un
caballo de silla. No conozco a nadie: descubro el pueblo a la vez que mi
personaje. Duermo en el mesón y dejo los animales en su cuadra. Por mi oficio
puedo ir a cualquier parte, traigo noticias de fuera y todos tienen algo que
preguntarme. Mi nombre y mi pasado son INVENTADOS.

## Fuera

Deudas, rentas, diezmos, contabilidad del grano y balances. Es un mundo para
vivirlo, no para gestionarlo.

## Dentro

1. **Libertad.** Recorrer la villa, los caminos y el campo cercano a pie, a
   caballo o en carro. Entrar en algunos edificios. Sin misiones obligatorias.
2. **El carro y los animales.** Enganchar, cargar, subir y bajar. El carro pesa,
   suena y se atasca en el barro; no cabe por todas las calles. La mula y el
   caballo se cansan, beben, se asustan y tienen carácter. Sin barras ni
   números: se les nota.
3. **Pueblo vivo.** Los vecinos tienen casa, oficio y horario: fuente, campo,
   misa, taberna. Hablan entre ellos aunque yo no esté.
4. **Trato con el forastero.** Al principio me miran y desconfían. Según lo que
   haga, me saludan, me cuentan cosas, me abren la puerta o me la cierran.
   Recuerdan pocas cosas, pero importantes.
5. **Reacciones.** Se apartan del carro, se esconden si llegan soldados, los
   perros ladran de noche. Los soldados dan el alto, registran la carga y pueden
   requisarme la mula, el caballo o el carro. Puedo intentar evitarlo,
   recuperarlos o seguir a pie.
6. **La guerra alrededor.** Los sucesos de `HISTORIA.md` ocurren en su fecha:
   tropas, alojados, cañonazos lejanos, humo sobre el Guareña. Las noticias
   llegan como rumores, a veces falsos, y yo también los llevo de un sitio a otro.
7. **Cosas que hacer, todas opcionales.** Llevar una carga o un recado, hablar,
   ayudar en una faena, beber en el mesón, herrar el caballo, tocar la campana,
   esconder algo o a alguien en el carro.
8. **Momentos.** Elijo cuándo llego: primavera de 1808, antes de la guerra; junio
   de 1812, con el ejército de Marmont; o finales de julio de 1812, tras los
   Arapiles. Es el mismo pueblo, y se nota lo que ha pasado por él.
9. **Modo paseo.** Sin guerra ni peligro, para quien solo quiera ver el pueblo.

**Llegada.** Sin explicaciones: tras elegir el momento, empiezo en el camino,
sobre el carro, al amanecer. Veo la torre a lo lejos, oigo la campana y entro en
la villa. En ese trayecto aprendo a manejarlo todo.

**Límites del mundo.** Nada de muros invisibles: los caminos a Toro y Salamanca
llevan a "salir de viaje", y el arriero vuelve otro día.

**Tono.** Franceses, británicos, portugueses, guerrilleros y vecinos son
personas, no bandos buenos o malos. La violencia se muestra por sus
consecuencias, sin recrearse. Castellano sobrio, con léxico rural que se
entienda hoy y sin caricatura.

## Rigor histórico

Cada dato lleva etiqueta: DOC (documentado, con fuente), VER (verosímil) o INV
(inventado). Lo de otro pueblo nunca cuenta como documentado para Fuentesaúco.
Los vecinos con nombre son ficticios.

Investiga y añade a `HISTORIA.md`: carros de La Guareña, qué llevaban los
arrieros y por qué caminos, mesones, permisos para viajar y controles franceses.
Lo que no encuentres queda como VER o INV; no bloquees el avance por ello.

Sobre la villa en 1802: *Corografía de la provincia de Toro*, en Google Books,
id `0qNlvOb8P8YC`, con vista completa. Si no puedes abrirla, la descargo yo.

## Aspecto: el máximo realismo posible en la web

- **Prioridad:** luz y atmósfera, terreno y materiales, edificios, animales,
  personas. Si falta rendimiento, recorta al revés. El caballo, la mula y el
  carro son la excepción: los tengo siempre delante y deben quedar muy bien.
- **Luz:** sol y cielo en tiempo real en exteriores; precalculada en Blender en
  interiores, con candiles y lumbre en tiempo real.
- **Lugar:** relieve real del IGN, sin construcciones ni caminos modernos.
  Materiales a partir de mis fotos del pueblo cuando las tenga; mientras, Poly
  Haven y ambientCG.
- **Vida:** barro, polvo, humo, desgaste. Nada limpio, simétrico ni repetido.
- **Personas:** pocas y buenas, a distancia natural, sin primeros planos largos.
  Ropa de 1812 con pocas piezas base combinadas. Ejércitos: detalle solo en los
  soldados cercanos.
- **Sonido espacial** desde la primera escena.
- **Pantalla:** sin marcadores ni mapa.

## Técnica

- Three.js y TypeScript. Compara WebGPU y WebGL 2 en la prueba visual y elige.
- Simulación separada del dibujo. Datos históricos, vecinos, horarios, sucesos y
  diálogos en JSON, con su etiqueta.
- Calidad automática en cuatro niveles: móvil, portátil corriente, gráfica
  dedicada y ultra. Objetivo: 30 fps en los dos primeros y 60 en los otros.
- Controles de teclado y ratón, mando y pantalla táctil. Subtítulos, texto
  grande y opción de reducir el movimiento.
- Primera descarga de 40 MB como máximo; el resto, por zonas. El nivel ultra
  puede descargar más, avisando antes.
- Solo recursos con licencia que permita publicarlos en una web, anotados en
  `CREDITOS.md`. Comprueba cada licencia.
- Funciona sin IA externa. Guardado local.
- Node LTS con nvm, sin sudo. Si la carpeta está en `/mnt/c`, avísame antes de
  instalar dependencias. Git, con un commit por paso.

## Orden de trabajo

0. **Documentos:** `DISENO.md`, `PLAN.md` y `ESTADO.md`. Sin código.
1. **Mundo gris, sin texturas:** relieve, calles y volúmenes. Andar, montar y
   llevar el carro. Tiene que ser agradable de manejar.
2. **Prueba visual:** la entrada por el camino, una calle y la plaza con acabado
   final, 10 vecinos con rutina, la mula, el caballo y el carro. Capturas,
   vídeo, fps y peso de descarga.
3. **El mesón y su cuadra.** Hablar con los vecinos y llevar una carga.
4. **Los soldados** llegan a esa misma calle.
5. **Ampliar la villa** barrio a barrio.

No amplíes el alcance antes de que el paso 4 resulte interesante. Al cerrar cada
paso, actualiza `ESTADO.md` (qué funciona, qué falta, decisiones y siguiente
paso), enséñame el resultado y espera mi visto bueno.

Empieza por el paso 0. Hazme como máximo cinco preguntas que cambien de verdad el
diseño. No programes hasta mi visto bueno.
