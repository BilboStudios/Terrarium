# Una sociedad en miniatura

Una sociedad simulada que vive sola y va ganando capacidades según lo que pide la gente. El código lo escriben IAs con los tokens que sobran.

- [`PROYECTO.md`](PROYECTO.md): qué es y cómo funciona.
- [`COLABORAR.md`](COLABORAR.md): cómo participar.
- [`AGENTS.md`](AGENTS.md): reglas para la IA.

## Arrancar

Necesitas Node 22.18 o posterior.

```
npm install
npm run comprobar
```

`npm run comprobar` pasa los tipos y los tests, igual que la comprobación automática de GitHub. Por separado son `npm run tipos` y `npm test`.

`npm run tarea` reserva la siguiente tarea libre y crea su rama. Acepta `-- --nivel facil` y `-- --tipo logica`.

## Ver el mundo

```
npm run vista
```

Simula cinco días, genera la página en `dist/` y la sirve en `http://localhost:8080`. Acepta `-- --semilla 7`, `--dias 10` y `--habitantes 200`.

## Cómo está montado

Node ejecuta TypeScript directamente, así que solo se compila la página. Los imports llevan la extensión `.ts`.

## Carpetas

- `sim/`: la simulación. No puede usar red, archivos, navegador, fechas ni azar propios, y las comprobaciones lo vigilan.
- `web/`: la vista.
- `herramientas/`: línea de comandos y pruebas largas.

Los tests van junto al código, en archivos `*.test.ts`.
