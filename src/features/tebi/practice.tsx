import {useEffect,useRef,useState} from 'react';
import {Link,useSearch} from '@tanstack/react-router';
import {Mic,Square,Volume2,Pause,Play,BookOpen} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {AppShell} from './shell';
import {Character,useTebi} from './context';
import {consumeTime,localDate,type Attempt} from './rules';
import {speak,cancelSpeech,type Recognition} from './voice';
import {tebiChat,type Emotion,type TebiReply} from './tebi-api';
import {WordCard,type WordInfo} from './word-card';
type Msg={role:'user'|'assistant';content:string};

// Conversación para aprender inglés: el micrófono se abre UNA vez y queda abierto.
// El usuario habla -> el frontend manda el texto al backend -> el backend habla con OpenAI
// -> TEBI contesta con voz. Mientras TEBI habla, el reconocimiento se pausa solo y vuelve al terminar.
export function Practice(){
 const {snapshot,history,saveSnapshot,user,profile,online,requireLogin,setNotice,topics,pickTopics}=useTebi();
 const search=useSearch({from:'/hablar'});
 const [tebiSpeaking,setTebiSpeaking]=useState(false),[listening,setListening]=useState(false),[voicing,setVoicing]=useState(false),[thinking,setThinking]=useState(false),[feedback,setFeedback]=useState('Toca el micrófono una sola vez y platica con TEBI.'),[resume,setResume]=useState(false),[ready,setReady]=useState(false),[spokenText,setSpokenText]=useState(''),[mood,setMood]=useState<Emotion>('neutral'),[word,setWord]=useState<WordInfo|null>(null);
 const snapshotRef=useRef(snapshot),recognition=useRef<Recognition|null>(null),stream=useRef<MediaStream|null>(null),audio=useRef<AudioContext|null>(null),animation=useRef(0),lastTick=useRef(0),generation=useRef(0),opening=useRef(false),micOpen=useRef(false),busy=useRef(false),isTebiSpeaking=useRef(false),messages=useRef<Msg[]>([]),pending=useRef<string|null>(null),wordRef=useRef<WordInfo|null>(null),expectEnglish=useRef(false),retries=useRef(0),lastSay=useRef('');
 const name=profile.avatar_name||'amigo';
 const topicsRef=useRef(topics);
 useEffect(()=>{topicsRef.current=topics;},[topics]);
 useEffect(()=>{snapshotRef.current=snapshot;},[snapshot]);
 useEffect(()=>{if(user&&!ready){setResume(snapshot.seconds>0);setReady(true);}},[user,snapshot.seconds,ready]);

 function abortRecognition(){const rec=recognition.current;recognition.current=null;if(rec){rec.onstart=null;rec.onend=null;rec.onerror=null;rec.onresult=null;try{rec.abort();}catch{/* ya estaba detenido */}}}
 function stopMic(){generation.current++;micOpen.current=false;opening.current=false;busy.current=false;abortRecognition();cancelSpeech();isTebiSpeaking.current=false;setTebiSpeaking(false);setThinking(false);setListening(false);setVoicing(false);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(audio.current){void audio.current.close();audio.current=null;}cancelAnimationFrame(animation.current);}

 // TEBI habla. Mientras habla no escucha (así no se oye a sí mismo); al terminar vuelve a escuchar.
 function tebiSay(text:string,lang:'es-MX'|'en-US'='es-MX'){
  const token=generation.current;lastSay.current=text;setSpokenText(text);busy.current=true;abortRecognition();isTebiSpeaking.current=true;setTebiSpeaking(true);
  speak(text,lang,()=>{isTebiSpeaking.current=true;setTebiSpeaking(true);},()=>{isTebiSpeaking.current=false;setTebiSpeaking(false);if(token!==generation.current)return;busy.current=false;if(micOpen.current)startRecognition();});
 }

 function startRecognition(){
  if(!micOpen.current||busy.current||recognition.current)return;
  const Constructor=window.SpeechRecognition??window.webkitSpeechRecognition;
  if(!Constructor){setNotice('Este navegador no reconoce voz. Abre TEBI en Chrome en Android o Safari en iPhone.');stopMic();return;}
  const rec=new Constructor();recognition.current=rec;
  // Solo el turno en que TEBI pide repetir una palabra se escucha en inglés; lo demás, en español de México.
  rec.lang=expectEnglish.current?'en-US':'es-MX';rec.continuous=true;rec.interimResults=true;
  rec.onresult=event=>{if(recognition.current!==rec)return;for(let i=event.resultIndex;i<event.results.length;i++){const result=event.results[i];if(result?.isFinal){const text=result[0].transcript.trim();if(text){void handleUser(text);return;}}}};
  rec.onerror=event=>{if(recognition.current!==rec)return;if(event.error==='not-allowed'||event.error==='service-not-allowed'){stopMic();setNotice('Permite el micrófono para hablar con TEBI.');}else if(event.error==='network'){stopMic();setNotice('No pude escuchar tu voz. Revisa la conexión e intenta de nuevo.');}};
  // El navegador corta el reconocimiento solo de vez en cuando: se reabre sin que el usuario toque nada.
  rec.onend=()=>{if(recognition.current!==rec)return;recognition.current=null;const token=generation.current;setTimeout(()=>{if(token===generation.current&&micOpen.current)startRecognition();},250);};
  try{rec.start();}catch{recognition.current=null;}
 }

 function recordAttempt(correct:boolean){
  const s=snapshotRef.current,phrase=pending.current,info=wordRef.current;if(!phrase)return;
  const attempt:Attempt={phrase,correct,silence:0,retries:retries.current,date:localDate(),level:s.level,...(info?{es:info.es,pron:info.pron}:{})};
  let updated={...s,attempts:[...s.attempts,attempt],errors:correct||s.errors.includes(phrase)?s.errors:[...s.errors,phrase]};
  if(correct){pending.current=null;retries.current=0;}
  else{retries.current++;if(retries.current>=4&&s.level>1){updated={...updated,level:s.level-1};retries.current=0;}}
  saveSnapshot(updated);snapshotRef.current=updated;
 }

 function applyReply(reply:TebiReply){
  setThinking(false);setMood(reply.emotion);
  if(reply.heardCorrect!==null)recordAttempt(reply.heardCorrect);
  expectEnglish.current=false;
  if(reply.word){if(reply.word.en!==pending.current)retries.current=0;pending.current=reply.word.en;wordRef.current=reply.word;setWord(reply.word);expectEnglish.current=true;}
  setFeedback('Habla cuando quieras.');
  tebiSay(reply.say);
 }

 async function askTebi(next:Msg[]){
  busy.current=true;abortRecognition();setThinking(true);setMood('neutral');setFeedback('TEBI está pensando...');
  const token=generation.current;messages.current=next;
  try{
   const reply=await tebiChat({data:{messages:next,topics:topicsRef.current,name:profile.avatar_name||'',level:snapshotRef.current.level,pendingWord:pending.current}});
   if(token!==generation.current)return;
   messages.current=[...next,{role:'assistant' as const,content:reply.say}].slice(-16);
   applyReply(reply);
  }catch{
   if(token!==generation.current)return;
   busy.current=false;setThinking(false);setFeedback('Habla cuando quieras.');setNotice('TEBI no pudo responder ahora. Sigue hablando, te escucho.');
   if(micOpen.current)startRecognition();
  }
 }
 async function handleUser(text:string){
  if(busy.current)return;
  await askTebi([...messages.current,{role:'user' as const,content:text.slice(0,600)}].slice(-16));
 }

 function finishDay(){stopMic();const text=`Ya acabamos por hoy, ${name}. Mañana seguimos.`;setFeedback(text);setMood('happy');tebiSay(text);}

 async function openMic(){
  if(!requireLogin())return;
  if(topics.length<3){pickTopics();return;}
  if(micOpen.current||opening.current)return;
  if(!navigator.onLine||document.visibilityState!=='visible'||snapshotRef.current.seconds>=600)return;
  if(!(window.SpeechRecognition??window.webkitSpeechRecognition)){setNotice('Este navegador no reconoce voz. Abre TEBI en Chrome en Android o Safari en iPhone.');return;}
  opening.current=true;const token=++generation.current;
  try{
   const media=await navigator.mediaDevices.getUserMedia({audio:true});
   // Un permiso puede resolverse después de cancelar: nunca dejar ese micrófono abierto.
   if(token!==generation.current){media.getTracks().forEach(track=>track.stop());return;}
   stream.current=media;const ctx=new AudioContext();audio.current=ctx;await ctx.resume();if(token!==generation.current)return;
   const analyser=ctx.createAnalyser();analyser.fftSize=1024;ctx.createMediaStreamSource(media).connect(analyser);const buffer=new Float32Array(analyser.fftSize);
   micOpen.current=true;opening.current=false;lastTick.current=performance.now();setListening(true);setResume(false);setFeedback('Micrófono abierto. Habla cuando quieras.');
   // Solo la voz detectada del usuario gasta tiempo; TEBI hablando, el silencio, sin internet o en segundo plano, no.
   const tick=(now:number)=>{
    if(token!==generation.current||!micOpen.current)return;
    analyser.getFloatTimeDomainData(buffer);const rms=Math.sqrt(buffer.reduce((sum,n)=>sum+n*n,0)/buffer.length);const active=rms>.025;
    setVoicing(active&&!isTebiSpeaking.current);
    const delta=Math.min((now-lastTick.current)/1000,.15);lastTick.current=now;
    const current=snapshotRef.current;const consumed=consumeTime(current.seconds,delta,active,isTebiSpeaking.current,navigator.onLine,document.visibilityState==='visible');
    if(consumed!==current.seconds){const updated={...current,seconds:consumed};snapshotRef.current=updated;saveSnapshot(updated);}
    if(consumed>=600){finishDay();return;}
    animation.current=requestAnimationFrame(tick);
   };
   animation.current=requestAnimationFrame(tick);
   if(messages.current.length===0){
    const first:Msg[]=search.phrase?[{role:'user',content:`(Quiero practicar otra vez "${search.phrase}". Enséñamela de nuevo y pídeme que la repita.)`}]:[];
    if(search.phrase){const known=[...snapshotRef.current.attempts,...history.flatMap(s=>s.attempts)].find(a=>a.phrase===search.phrase);pending.current=search.phrase;if(known?.es){const info={en:search.phrase,es:known.es,pron:known.pron??''};wordRef.current=info;setWord(info);}}
    void askTebi(first);
   }else startRecognition();
  }catch{if(token!==generation.current)return;stopMic();setNotice('No pude abrir el micrófono. Permite el acceso e intenta otra vez.');}
 }

 useEffect(()=>{const pause=()=>stopMic();const hidden=()=>{if(document.visibilityState!=='visible')pause();};window.addEventListener('offline',pause);window.addEventListener('pagehide',pause);document.addEventListener('visibilitychange',hidden);return()=>{pause();window.removeEventListener('offline',pause);window.removeEventListener('pagehide',pause);document.removeEventListener('visibilitychange',hidden);};},[]);

 const bubble=spokenText||`Hola ${name}, toca el micrófono y empezamos a platicar.`;
 const status=tebiSpeaking?'TEBI está hablando...':thinking?'TEBI está pensando...':listening?(voicing?`Te escucho, ${name}...`:'Micrófono abierto. Habla cuando quieras.'):snapshot.seconds>=600?'Mañana seguimos':feedback;
 return <AppShell><main className="talk-screen" aria-label="Hablar con TEBI">
 <div className="talk-intro">{resume&&<div className="resume-band"><p>Hola {name}, ¿seguimos?</p><Button size="sm" onClick={()=>{setResume(false);void openMic();}}><Play/>Seguir</Button><Button size="sm" variant="ghost" onClick={()=>setResume(false)}>Ahora no</Button></div>}
 <h1 className="eyebrow">HABLAR CON TEBI · NIVEL {snapshot.level}</h1><div className="talk-bubble" role="status">{bubble}</div>{word&&<WordCard word={word} compact/>}</div>
 <div className="talk-stage"><Character speaking={tebiSpeaking} listening={listening} mood={mood}/></div>
 <div className="talk-bottom"><p className="talk-voice-status" role="status">{status}</p>
 <div className="talk-primary-actions"><Button size="lg" className="mic-button" disabled={!online||snapshot.seconds>=600} aria-label={listening?'Pausar micrófono':'Toca para hablar'} onClick={()=>{if(listening)stopMic();else void openMic();}}>{listening?<Square/>:<Mic/>}{listening?'Pausar':'Toca para hablar'}</Button><Button asChild size="lg" variant="outline"><Link to="/errores"><BookOpen/>Mis Errores</Link></Button></div>
 <div className="talk-controls"><Button variant="outline" onClick={()=>{if(lastSay.current)tebiSay(lastSay.current);}} disabled={tebiSpeaking||thinking||!online||!lastSay.current}><Volume2/>Escuchar</Button><Button variant="ghost" onClick={stopMic}><Pause/>Pausa</Button></div>
 <div className="progress-track"><progress value={600-snapshot.seconds} max={600} aria-label="Tiempo restante"/></div></div></main></AppShell>;
}
