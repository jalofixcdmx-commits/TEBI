import {describe,it,expect} from 'vitest';
import {TOPIC_IDS,TOPIC_LABELS,TOPICS_REQUIRED,toggleTopic,parseTopics} from './topics';
describe('TEBI topics',()=>{
 it('offers exactly the 8 topics',()=>{expect(TOPIC_IDS).toHaveLength(8);expect(Object.values(TOPIC_LABELS)).toEqual(['Música','Fútbol / Deportes','Películas y series','Videojuegos','Viajes','Tecnología','Anime / Comics','Escuela / Trabajo']);});
 it('lets the user choose only 3',()=>{let t=toggleTopic([],'musica');t=toggleTopic(t,'futbol');t=toggleTopic(t,'viajes');expect(t).toHaveLength(TOPICS_REQUIRED);expect(toggleTopic(t,'anime')).toEqual(t);});
 it('lets the user change a topic later',()=>{const t=toggleTopic(['musica','futbol','viajes'],'futbol');expect(t).toEqual(['musica','viajes']);expect(toggleTopic(t,'anime')).toEqual(['musica','viajes','anime']);});
 it('ignores invented topics when reading saved ones',()=>{expect(parseTopics('["musica","inventado","viajes"]')).toEqual(['musica','viajes']);expect(parseTopics('no es json')).toEqual([]);expect(parseTopics(null)).toEqual([]);});
});
