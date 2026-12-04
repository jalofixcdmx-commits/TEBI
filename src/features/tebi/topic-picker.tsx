import {Music,Trophy,Clapperboard,Gamepad2,Plane,Cpu,Sparkles,GraduationCap,Check} from 'lucide-react';
import {TOPIC_IDS,TOPIC_LABELS,TOPICS_REQUIRED,toggleTopic,type TopicId} from './topics';
const icons={musica:Music,futbol:Trophy,peliculas:Clapperboard,videojuegos:Gamepad2,viajes:Plane,tecnologia:Cpu,anime:Sparkles,escuela:GraduationCap} as const;
export function TopicPicker({value,onChange}:{value:TopicId[];onChange:(topics:TopicId[])=>void}){
 return <div className="topic-picker"><div className="topic-grid" role="group" aria-label="Tus 3 temas">{TOPIC_IDS.map(id=>{const Icon=icons[id];const on=value.includes(id);return <button key={id} type="button" className={`topic-chip ${on?'selected':''}`} aria-pressed={on} onClick={()=>onChange(toggleTopic(value,id))}><Icon/><span>{TOPIC_LABELS[id]}</span>{on&&<Check className="topic-check"/>}</button>;})}</div><p className="topic-count" role="status">{value.length} de {TOPICS_REQUIRED}</p></div>;
}
