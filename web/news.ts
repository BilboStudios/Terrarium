import type { NewsItem } from './recording.ts';

/** Cuenta un suceso en una frase. Devuelve null si no sabe contarlo. */
export function describe({ type, cause, people }: NewsItem): string | null {
  const [a, b, c] = people;
  const name = (person: NewsItem['people'][number] | undefined) =>
    person ? `${person.sex === 'female' ? 'la' : 'el'} ${person.id}` : 'alguien';
  // "de el" y "a el" se contraen.
  const of = (person: NewsItem['people'][number] | undefined) => `de ${name(person)}`.replace('de el ', 'del ');
  const to = (person: NewsItem['people'][number] | undefined) => `a ${name(person)}`.replace('a el ', 'al ');
  const phrases: Record<string, () => string> = {
    arrival: () => 'Llega un grupo de desconocidos',
    birth: () => `Nace ${name(a)}, ${a?.sex === 'male' ? 'hijo' : 'hija'} ${of(b)} y ${of(c)}`,
    death: () => `Muere ${name(a)}${cause === 'old-age' ? ', de vejez' : cause === 'starving' ? ', de hambre' : ''}`,
    couple: () => `${name(a)} y ${name(b)} ya son pareja`,
    separation: () => `${name(a)} deja ${to(b)}`,
    enmity: () => `${name(a)} no soporta ${to(b)}${cause === 'dispute' ? ': se quedó con su comida' : ''}`,
    'falling-out': () => `${name(a)} ya no considera ${a?.sex === 'male' ? 'amigo' : 'amiga'} ${to(b)}`,
    reconciliation: () => `${name(a)} perdona ${to(b)}`,
  };
  const text = phrases[type]?.();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}
