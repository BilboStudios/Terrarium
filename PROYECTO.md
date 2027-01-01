# Una sociedad en miniatura (nombre por decidir)

Una sociedad simulada que vive sola las 24 horas. Empieza sin casi nada, y va ganando capacidades (dinero, casas, mentiras, religión...) según lo que pide la gente. El código lo escriben IAs con los tokens que nos sobran al final de la semana.

No tiene ánimo de lucro. Tiene que ser divertido de mirar.

## Principios

1. **Los habitantes son código tradicional, no agentes de IA.** La IA escribe las reglas; el mundo funciona sin gastar tokens.
2. **Nadie controla a los habitantes.** Todos miramos, nosotros incluidos. Se puede mandar a uno, pero al llegar hace su vida.
3. **Las historias salen de combinar reglas.** No se escriben guiones para personajes concretos.
4. **El mundo no se reinicia con los cambios.** Lo que ya existía sigue ahí y convive con lo nuevo.
5. **El periódico puede exagerar el tono, pero nunca inventar hechos.**

## El tiempo

| En el mundo | En la realidad |
|---|---|
| 1 día | 1 hora |
| 1 año (24 días) | 1 día |
| 7 años | 1 semana |
| 18 años, edad adulta | 18 días |
| Una vida de 70 años | 10 semanas |

## Con qué empieza el mundo

Un descampado con agua, arbustos con comida que vuelve a crecer y unas 50 personas.

- **Cuerpo:** hambre, sueño, edad, nacimiento y muerte.
- **Carácter:** unos pocos rasgos que se heredan en parte.
- **Relaciones:** se caen bien o mal según lo que ocurre entre ellos.

No hay casas, ni dinero, ni oficios, ni nombres. Mientras no haya nombres, la web y el periódico usan un número interno y una descripción ("la mujer del río").

## Cómo deciden los habitantes

Cada habitante puntúa las acciones que tiene disponibles según sus necesidades, su carácter, sus relaciones y sus recuerdos. Elige entre las mejores, con algo de azar.

Cada decisión importante guarda su motivo, para poder explicar en la web por qué alguien hizo algo.

## Cómo evoluciona

1. Cualquiera pide lo que quiera.
2. Una IA resume las peticiones, agrupa las que significan lo mismo y descarta las ofensivas, con el motivo en una línea.
3. Se ordenan por el número de **personas** que lo piden (no de mensajes) y por antigüedad.
4. Las peticiones grandes se dividen en tareas pequeñas.
5. Uno de nosotros da el visto bueno y la tarea entra en la cola como issue. Puede tardar mucho en hacerse.
6. Cada domingo entran en el mundo las tareas cerradas. Si no hay ninguna, no cambia nada.

La cola es pública, con el estado de cada petición.

### Seguridad de las peticiones

Las peticiones son textos de desconocidos, y alguno intentará dar órdenes a la IA.

- La IA que las lee no tiene acceso al repo ni a ninguna cuenta. Solo devuelve una ficha con formato fijo: idea, categoría y número de personas.
- La IA que programa nunca ve el mensaje original, solo la tarea aprobada.
- La IA que programa no tiene acceso a contraseñas ni a la red social.

## La web

Solo sirve para observar. No hace falta registrarse, salvo para mandar un personaje.

- El pueblo visto desde arriba, con zoom.
- Ficha de cada habitante: qué hace, con quién se lleva bien o mal, qué ha vivido.
- Seguir a un habitante (se guarda en el navegador).
- "Mientras no estabas": resumen desde la última visita.
- Hemeroteca y línea de tiempo de los cambios.
- Cola de peticiones.
- Tu personaje (ver abajo).
- Enlace propio para cada habitante y cada noticia.

**Funcionamiento:** el mundo se calcula en un solo sitio. Cada hora se publica un archivo con el siguiente día del mundo, y el navegador lo reproduce como si fuera en directo. La web es estática y no puede modificar el mundo.

### Tu personaje

Quien entra con su cuenta de Google puede mandar un habitante, uno por persona.

- Elige su aspecto y su carácter, no su nombre: se gana un mote, como los demás.
- Llega como un forastero más, en una de las siguientes publicaciones. Si no hay sitio, espera su turno.
- No se controla ni se puede cambiar. Si muere, se puede mandar otro.
- Las cuentas están en Supabase (`supabase/`), fuera del mundo. Al mundo solo entra un identificador al azar, y si Supabase falla, el mundo sigue.
- El correo nunca se publica, y la cuenta se puede borrar.

## El periódico y la red social

- Cada suceso tiene una puntuación de interés. Solo se publica lo que la supera.
- Las noticias cortas usan plantillas. El resumen semanal lo escribe una IA a partir de los hechos registrados.
- La cuenta se identifica como una simulación automática.
- Al principio, las publicaciones se aprueban a mano.
- La cuenta se abre cuando el mundo lleve unas semanas dando historias que nos hagan gracia.

## El fin del mundo

La extinción es posible y se respeta.

1. El pueblo queda vacío unos días y sale el último número del periódico.
2. Se publica la autopsia, con la cadena de causas.
3. Llega un grupo nuevo al **mismo mapa, con las ruinas**.
4. Las capacidades siguen programadas, pero los nuevos tienen que redescubrirlas o aprenderlas de las ruinas.

Si la causa es un fallo del código, se recupera la copia anterior. Se guarda una copia al día, y nos llega un aviso si la población cae de golpe.

Frenos naturales: con menos gente toca a más comida, y a veces llegan forasteros.

## Colaboradores

- Cada tarea es una issue de GitHub, con tipo y nivel. La guía está en `COLABORAR.md`.
- Cada persona trabaja en su fork, con su propia IA y su propia cuenta.
- Una tarea reservada a la vez por persona. A los 7 días sin avances, se libera.
- Cada cambio pasa por comprobaciones automáticas, la revisión de una IA y **siempre** el visto bueno de un mantenedor.
- Las comprobaciones de código ajeno se ejecutan sin acceso a ninguna clave.
- Empezamos con 3 o 4 conocidos y un máximo de pull requests abiertas a la vez, para poder revisarlas bien.

Antes de abrir el repo:

- [ ] Proteger `main` y `mundo`: sin push directo y con comprobaciones obligatorias
- [ ] Exigir nuestra aprobación en los archivos protegidos (`CODEOWNERS`)
- [ ] Exigir aprobación para ejecutar automatizaciones de gente nueva
- [x] Quitar de `AGENTS.md` el permiso para unir la propia pull request

## Fases

1. **El mundo funciona.** Simulación, pruebas y vista básica. Solo nosotros dos.
2. **El mundo se publica.** Web, periódico y avance automático cada hora.
3. **El mundo escucha.** Red social, peticiones y cola pública.
4. **Se abre a colaboradores.** Tareas marcadas por tipo y dificultad, para que cada IA coja las que se le dan bien.

No se empieza una fase hasta que la anterior aguanta.

## Por decidir

- [x] Nombre del proyecto: Terrarium
- [ ] Frecuencia del fin del mundo: casi legendario o cada pocos meses. Mientras no se decida, el objetivo es que un 5 % de las simulaciones de 100 años acabe en extinción
- [ ] Red social con la que empezar
- [x] Dónde se ejecuta el avance de cada hora: en GitHub Actions, con la web en GitHub Pages
- [ ] Licencia del código, antes de abrirlo a más gente
