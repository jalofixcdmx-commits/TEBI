// Los ÚNICOS 8 temas que el usuario puede escoger. Se escogen exactamente 3.
export const TOPIC_IDS = ['musica', 'futbol', 'peliculas', 'videojuegos', 'viajes', 'tecnologia', 'anime', 'escuela'] as const;
export type TopicId = (typeof TOPIC_IDS)[number];
export const TOPIC_LABELS: Record<TopicId, string> = {
  musica: 'Música',
  futbol: 'Fútbol / Deportes',
  peliculas: 'Películas y series',
  videojuegos: 'Videojuegos',
  viajes: 'Viajes',
  tecnologia: 'Tecnología',
  anime: 'Anime / Comics',
  escuela: 'Escuela / Trabajo',
};
export const TOPICS_REQUIRED = 3;

export function toggleTopic(selected: TopicId[], id: TopicId): TopicId[] {
  if (selected.includes(id)) return selected.filter(x => x !== id);
  if (selected.length >= TOPICS_REQUIRED) return selected;
  return [...selected, id];
}

export function parseTopics(raw: string | null): TopicId[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const valid = value.filter((x): x is TopicId => typeof x === 'string' && (TOPIC_IDS as readonly string[]).includes(x));
    return [...new Set(valid)].slice(0, TOPICS_REQUIRED);
  } catch {
    return [];
  }
}

const key = (userId: string) => `tebi:topics:${userId}`;
export function loadTopics(userId: string): TopicId[] {
  try { return parseTopics(localStorage.getItem(key(userId))); } catch { return []; }
}
export function storeTopics(userId: string, topics: TopicId[]) {
  try { localStorage.setItem(key(userId), JSON.stringify(topics)); } catch { /* sin espacio: se pide de nuevo */ }
}
