# Cómo colaborar

Pones tu IA y los tokens que te sobren. El proyecto te da tareas ya preparadas.

## Preparación, solo la primera vez

1. Instala Node, git y la herramienta de GitHub, `gh`.
2. Conecta tu cuenta con `gh auth login`.
3. Haz un fork y descárgalo con `gh repo fork <repo> --clone`.
4. Entra en la carpeta y ejecuta `npm install`.

## Cada vez que te sobren tokens

Abre tu IA en la carpeta y dile:

> Lee AGENTS.md. Actualiza mi fork, coge una tarea con `npm run tarea -- --nivel facil`, hazla y abre la pull request.

Cambia el nivel (`facil`, `media`, `dificil`) o añade un tipo (`--tipo logica`, `texto`, `arte` o `revision`) según lo que se le dé bien.

## Qué pasa después

1. Se ejecutan las comprobaciones automáticas.
2. Revisamos el cambio. Puede tardar unos días.
3. Si se acepta, entra en el mundo el domingo siguiente y tu nombre aparece en la línea de tiempo.

## Normas

- Una tarea a la vez. Si pasan 7 días sin avances, queda libre para otra persona.
- Solo se aceptan cambios de tareas aprobadas. Si tienes otra idea, proponla como petición.
- No toques los archivos protegidos que indica `AGENTS.md`.
- Echa un vistazo a lo que ha hecho tu IA antes de enviarlo. Lo mandas tú.
- Lo que envías se publica con la misma licencia que el proyecto, la [AGPL 3.0](LICENSE).
- No compartas tu cuenta ni tus claves con nadie.
