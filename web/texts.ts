// Todos los textos de la página, en cada idioma. En index.html, data-text y data-label dicen cuál va en cada sitio.

export type Language = 'es' | 'en';

const es = {
  title: 'Terrarium: una sociedad en miniatura',
  map: 'Mapa del mundo visto desde arriba. Con las flechas te mueves, con más y menos cambias el zoom y con la barra espaciadora pausas.',
  loading: 'Cargando el mundo…',
  failed: 'Ahora mismo no se puede mostrar el mundo. Vuelve a probar dentro de un rato.',
  live: 'En directo',
  news: 'Últimos sucesos',
  source: 'Código abierto',
  zoomIn: 'Acercar',
  zoomOut: 'Alejar',
  play: 'Reproducir',
  pause: 'Pausar',
  timeline: 'Momento del mundo',
  speed: 'Velocidad',
  close: 'Cerrar ficha',
  notFound: 'No hay nadie con ese número en este momento.',
  partner: 'Pareja',
  mother: 'Madre',
  father: 'Padre',
  children: 'Hijos',
  friends: 'Amigos',
  enemies: 'No soporta',
  life: 'Su vida',
  date: (year: number, day: number) => `Año ${year}, día ${day}`,
  population: (total: number, asleep: number) =>
    `${total} ${total === 1 ? 'habitante' : 'habitantes'}${asleep > 0 ? `, ${asleep} durmiendo` : ''}`,
};

const en: typeof es = {
  title: 'Terrarium: a miniature society',
  map: 'Map of the world seen from above. Use the arrow keys to move, plus and minus to zoom, and the space bar to pause.',
  loading: 'Loading the world…',
  failed: 'The world can’t be shown right now. Try again in a while.',
  live: 'Live',
  news: 'Latest events',
  source: 'Open source',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  play: 'Play',
  pause: 'Pause',
  timeline: 'Moment in the world',
  speed: 'Speed',
  close: 'Close profile',
  notFound: 'There’s nobody with that number right now.',
  partner: 'Partner',
  mother: 'Mother',
  father: 'Father',
  children: 'Children',
  friends: 'Friends',
  enemies: 'Can’t stand',
  life: 'Life so far',
  date: (year, day) => `Year ${year}, day ${day}`,
  population: (total, asleep) =>
    `${total} ${total === 1 ? 'inhabitant' : 'inhabitants'}${asleep > 0 ? `, ${asleep} asleep` : ''}`,
};

export const TEXTS: Record<Language, typeof es> = { es, en };

/** Textos que no dependen de ningún dato. */
export type FixedText = { [K in keyof typeof es]: (typeof es)[K] extends string ? K : never }[keyof typeof es];

/** Idioma guardado o, si no hay, el primero del navegador que tengamos. */
export function chooseLanguage(saved: string | null, preferred: readonly string[]): Language {
  for (const candidate of [saved ?? '', ...preferred]) {
    const language = candidate.slice(0, 2).toLowerCase();
    if (language === 'es' || language === 'en') return language;
  }
  return 'en';
}
