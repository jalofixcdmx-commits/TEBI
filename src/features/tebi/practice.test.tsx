import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {Practice} from './practice';
import {freshSnapshot,type Attempt} from './rules';
import type {Recognition} from './voice';

const state=vi.hoisted(()=>({snapshot:{},saveSnapshot:vi.fn(),setNotice:vi.fn(),pickTopics:vi.fn(),topics:['musica','futbol','viajes'] as string[],speak:vi.fn(),chat:vi.fn(),stop:vi.fn(),active:false,finish:null as (()=>void)|null}));
vi.mock('./context',()=>({useTebi:()=>({snapshot:state.snapshot,history:[],saveSnapshot:state.saveSnapshot,setNotice:state.setNotice,user:{id:'test'},profile:{avatar_name:'Davi'},online:true,requireLogin:()=>true,topics:state.topics,pickTopics:state.pickTopics}),Character:()=>null}));
vi.mock('./shell',()=>({AppShell:({children}:{children:React.ReactNode})=><>{children}</>}));
vi.mock('./word-card',()=>({WordCard:({word}:{word:{en:string}})=><p>{word.en}</p>}));
vi.mock('@tanstack/react-router',()=>({useSearch:()=>({}),Link:({children}:{children:React.ReactNode})=><a>{children}</a>}));
vi.mock('./voice',()=>({speak:(text:string,lang:string,start:()=>void,end:()=>void)=>{state.speak(text,lang);state.finish=end;start();},cancelSpeech:vi.fn()}));
vi.mock('./tebi-api',()=>({tebiChat:(...args:unknown[])=>state.chat(...args)}));
const sessions:FakeRecognition[]=[];
class FakeRecognition implements Recognition {
 lang='';continuous=false;interimResults=false;
 onstart:Recognition['onstart']=null;onend:Recognition['onend']=null;onerror:Recognition['onerror']=null;onresult:Recognition['onresult']=null;
 constructor(){sessions.push(this);}
 start(){this.onstart?.();}stop(){}abort(){}
}
class FakeAudio {
 resume(){return Promise.resolve();}close(){return Promise.resolve();}
 createMediaStreamSource(){return {connect:vi.fn()};}
 createAnalyser(){return {fftSize:1024,getFloatTimeDomainData:(data:Float32Array)=>data.fill(state.active?.1:0)};}
}
const greeting={say:'Hola Davi, ¿qué música te gusta? En inglés, agua es water.',word:{en:'water',es:'agua',pron:'wa - rer'},emotion:'happy',heardCorrect:null};
beforeEach(()=>{
 vi.useFakeTimers();vi.clearAllMocks();sessions.length=0;state.snapshot=freshSnapshot();state.topics=['musica','futbol','viajes'];state.active=false;state.finish=null;state.chat.mockResolvedValue(greeting);
 vi.stubGlobal('AudioContext',FakeAudio);window.SpeechRecognition=FakeRecognition;
 Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:vi.fn().mockResolvedValue({getTracks:()=>[{stop:state.stop}]})}});
});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();delete window.SpeechRecognition;});
const flush=()=>act(async()=>{await vi.advanceTimersByTimeAsync(10);});
async function begin(){render(<Practice/>);await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Toca para hablar'}));});await flush();}
const say=(rec:FakeRecognition|undefined,text:string)=>{rec?.onresult?.({resultIndex:0,results:[{isFinal:true,0:{transcript:text}}]});};

describe('open microphone conversation',()=>{
 it('opens the microphone once and TEBI starts the conversation by talking',async()=>{
  await begin();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  expect(state.chat).toHaveBeenCalledTimes(1);
  expect(state.chat.mock.calls[0]?.[0]).toMatchObject({data:{messages:[],topics:['musica','futbol','viajes'],name:'Davi'}});
  expect(state.speak).toHaveBeenCalledWith(greeting.say,'es-MX');
  expect(screen.getByText('water')).toBeTruthy();
 });
 it('listens again by itself after TEBI talks, with no extra click, and answers what the user says',async()=>{
  await begin();expect(sessions).toHaveLength(0);
  await act(async()=>{state.finish?.();});expect(sessions).toHaveLength(1);
  expect(sessions[0]?.continuous).toBe(true);expect(sessions[0]?.lang).toBe('en-US');
  state.chat.mockResolvedValueOnce({say:'Cuéntame más de tu música.',word:null,emotion:'interested',heardCorrect:true});
  await act(async()=>{say(sessions[0],'water');});await flush();
  expect(state.chat).toHaveBeenCalledTimes(2);
  expect(state.chat.mock.calls[1]?.[0]).toMatchObject({data:{pendingWord:'water'}});
  expect(state.speak).toHaveBeenLastCalledWith('Cuéntame más de tu música.','es-MX');
  await act(async()=>{state.finish?.();});expect(sessions).toHaveLength(2);expect(sessions[1]?.lang).toBe('es-MX');
 });
 it('reopens recognition when the browser ends it on its own',async()=>{
  await begin();await act(async()=>{state.finish?.();});const first=sessions[0];
  await act(async()=>{first?.onend?.();await vi.advanceTimersByTimeAsync(300);});expect(sessions).toHaveLength(2);
 });
 it('saves a correct repetition and never says "muy bien"',async()=>{
  await begin();await act(async()=>{state.finish?.();});
  state.chat.mockResolvedValueOnce({say:'Ahora dime, ¿cuál es tu canción favorita?',word:null,emotion:'happy',heardCorrect:true});
  await act(async()=>{say(sessions[0],'water');});await flush();
  const saved=state.saveSnapshot.mock.calls.at(-1)?.[0] as {attempts:Attempt[]}|undefined;
  expect(saved?.attempts[0]).toMatchObject({phrase:'water',correct:true,es:'agua',pron:'wa - rer'});
  for(const call of state.speak.mock.calls)expect(String(call[0])).not.toMatch(/muy bien/i);
 });
 it('keeps the word as an error and encourages when the user fails',async()=>{
  await begin();await act(async()=>{state.finish?.();});
  state.chat.mockResolvedValueOnce({...greeting,say:'Casi. Inténtalo otra vez, tú puedes.',emotion:'encouraging',heardCorrect:false});
  await act(async()=>{say(sessions[0],'guater');});await flush();
  const saved=state.saveSnapshot.mock.calls.at(-1)?.[0] as {errors:string[]}|undefined;
  expect(saved?.errors).toEqual(['water']);
 });
 it('asks for the 3 topics before opening the microphone',async()=>{
  state.topics=['musica'];render(<Practice/>);await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Toca para hablar'}));});await flush();
  expect(state.pickTopics).toHaveBeenCalledTimes(1);expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
 });
 it('consumes voice time, but not silence or TEBI speech',async()=>{
  await begin();state.active=true;await act(async()=>{vi.advanceTimersByTime(1000);});expect(state.saveSnapshot).not.toHaveBeenCalled();
  await act(async()=>{state.finish?.();});
  state.active=false;await act(async()=>{vi.advanceTimersByTime(1000);});expect(state.saveSnapshot).not.toHaveBeenCalled();
  state.active=true;await act(async()=>{vi.advanceTimersByTime(1000);});const voiceSave=state.saveSnapshot.mock.calls.at(-1)?.[0] as {seconds:number}|undefined;expect(voiceSave?.seconds).toBeGreaterThan(.9);
 });
 it('closes the microphone when the user pauses',async()=>{
  await begin();fireEvent.click(screen.getByRole('button',{name:'Pausa'}));await act(async()=>{state.finish?.();});
  expect(state.stop).toHaveBeenCalledTimes(1);expect(sessions).toHaveLength(0);
 });
 it('releases a microphone permission resolved after cancellation',async()=>{
  let resolve:((stream:{getTracks:()=>{stop:()=>void}[]})=>void)|undefined;
  vi.mocked(navigator.mediaDevices.getUserMedia).mockImplementation(()=>new Promise(done=>{resolve=done as typeof resolve;}));
  render(<Practice/>);await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Toca para hablar'}));});
  fireEvent.click(screen.getByRole('button',{name:'Pausa'}));await act(async()=>{resolve?.({getTracks:()=>[{stop:state.stop}]});});
  expect(state.stop).toHaveBeenCalledTimes(1);expect(sessions).toHaveLength(0);expect(state.chat).not.toHaveBeenCalled();
 });
});
