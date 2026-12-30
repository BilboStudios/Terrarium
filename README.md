# Terrarium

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

## El mundo en directo

La acción [Directo](.github/workflows/directo.yml) se ejecuta cada hora, y también al cambiar `main`: recupera el mundo, lo avanza hasta la hora actual, guarda una copia y publica la web. Un día del mundo dura una hora real. Mientras esté en pruebas usa lo que haya en `main`.

- Cada vez deja preparados 48 días por delante, así que puede fallar o retrasarse dos días reales sin que se note. GitHub no garantiza el horario. Esos días están en los archivos publicados, aunque la página no los enseñe hasta que llegan.
- Los días por delante se rehacen en cada ejecución, así que un cambio en las reglas se nota en la siguiente. Puede cambiar también lo que iba del día en curso.
- Las copias están en la release `mundo-en-directo`: todas las de los dos últimos días y una diaria durante un mes. Para volver a una anterior, borra las posteriores.
- Si no encuentra el mundo guardado, se para en vez de empezar otro.
- Cada habitante, vivo o muerto, tiene su ficha en `person-N.json`. Se abre tocándolo en el mapa o con la dirección de la web acabada en `#N`.
- El periódico de cada año está en `paper-N.json` y se abre en `#numero-N`. Las frases están en `web/paper-texts.ts` y solo pueden contar datos del registro de sucesos.

`npm run directo` hace lo mismo en tu ordenador, en la carpeta `directo/`, y no publica nada.

## Cómo está montado

Node ejecuta TypeScript directamente, así que solo se compila la página. Los imports llevan la extensión `.ts`.

## Carpetas

- `sim/`: la simulación. No puede usar red, archivos, navegador, fechas ni azar propios, y las comprobaciones lo vigilan.
- `web/`: la vista.
- `herramientas/`: línea de comandos y pruebas largas.

Los tests van junto al código, en archivos `*.test.ts`.

## Licencia

[AGPL 3.0](LICENSE). Puedes usarlo, cambiarlo y compartirlo. Si publicas una versión modificada, aunque solo sea como web, tienes que ofrecer también su código.
