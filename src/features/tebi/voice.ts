export type RecognitionResult = { results: {isFinal:boolean; 0:{transcript:string}}[]; resultIndex:number };
import {getVolume,subscribeVolume} from './audio-settings';
import {tebiSpeak} from './tebi-api';
export interface Recognition { lang:string; continuous:boolean; interimResults:boolean; onstart:(()=>void)|null; onresult:((event:RecognitionResult)=>void)|null; onend:(()=>void)|null; onerror:((event:{error:string})=>void)|null; start:()=>void; stop:()=>void; abort:()=>void; }
declare global {interface Window {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition;}}
let cleanup: (()=>void)|null = null;
export function cancelSpeech() {
 cleanup?.(); cleanup=null;
 if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
}

// Audio ya generado por el backend (OpenAI), para no pedir dos veces la misma palabra.
const audioCache = new Map<string,string>();
async function fetchAudio(text:string, lang:'es-MX'|'en-US') {
 const key=`${lang}|${text}`;
 const cached=audioCache.get(key);
 if(cached)return cached;
 const {audio,mime}=await tebiSpeak({data:{text,lang}});
 const bytes=Uint8Array.from(atob(audio),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
 if(audioCache.size>=40){const first=audioCache.keys().next().value;if(first!==undefined){const old=audioCache.get(first);if(old)URL.revokeObjectURL(old);audioCache.delete(first);}}
 audioCache.set(key,url);
 return url;
}

// Respaldo si el backend no responde: voz del navegador, lo más natural y grave posible (nunca aguda).
const MALE_VOICE=/jorge|juan|diego|carlos|raul|raúl|pablo|miguel|male|hombre|david|daniel|alex|aaron|guy|mark/i;
function browserSpeak(text:string, lang:string, onStart:()=>void, finish:()=>void) {
 if(typeof window==='undefined'||!('speechSynthesis' in window)){finish();return ()=>{};}
 const voices=window.speechSynthesis.getVoices();
 const sameLang=voices.filter(v=>v.lang.replace('_','-')===lang);
 const sameBase=voices.filter(v=>v.lang.startsWith(lang.slice(0,2)));
 const voice=sameLang.find(v=>MALE_VOICE.test(v.name))??sameBase.find(v=>MALE_VOICE.test(v.name))??sameLang[0]??sameBase[0];
 const u=new SpeechSynthesisUtterance(text);
 u.lang=lang;u.rate=.95;u.pitch=1;u.volume=getVolume();if(voice)u.voice=voice;
 u.onstart=onStart;u.onend=finish;u.onerror=finish;
 // Algunos motores nunca avisan que terminaron; se libera la pantalla con seguridad.
 const timer=setTimeout(()=>{window.speechSynthesis.cancel();finish();},Math.max(10000,text.length*180+5000));
 const unsubscribe=subscribeVolume(()=>{u.volume=getVolume();});
 window.speechSynthesis.speak(u);
 return ()=>{clearTimeout(timer);unsubscribe();u.onstart=null;u.onend=null;u.onerror=null;};
}

export function speak(text:string, lang:'es-MX'|'en-US'|string='es-MX', onStart?:()=>void,onEnd?:()=>void) {
 cancelSpeech();
 const target:'es-MX'|'en-US'=lang.startsWith('en')?'en-US':'es-MX';
 let finished=false,started=false;
 let audio:HTMLAudioElement|null=null;
 let stopBrowser:(()=>void)|null=null;
 let unsubscribe=()=>{};
 const start=()=>{if(started)return;started=true;onStart?.();};
 const finish=()=>{if(finished)return;finished=true;unsubscribe();stopBrowser?.();cleanup=null;onEnd?.();};
 cleanup=()=>{finished=true;unsubscribe();stopBrowser?.();if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio=null;}};
 const fallback=()=>{if(finished||stopBrowser)return;if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio=null;}unsubscribe();stopBrowser=browserSpeak(text,target,start,finish);};
 void (async()=>{
  try{
   const url=await fetchAudio(text,target);
   if(finished)return;
   const player=new Audio(url);audio=player;
   player.volume=getVolume();
   unsubscribe=subscribeVolume(()=>{player.volume=getVolume();});
   player.onplaying=start;player.onended=finish;player.onerror=fallback;
   await player.play();
  }catch{fallback();}
 })();
}
