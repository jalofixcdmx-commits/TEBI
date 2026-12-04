import {Volume2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {speak} from './voice';
export type WordInfo={en:string;es:string;pron:string};
// La palabra nueva en inglés: grande, en negritas y en verde TEBI, con su significado y cómo se pronuncia.
export function WordCard({word,compact=false}:{word:WordInfo;compact?:boolean}){
 return <div className={`word-card ${compact?'compact':''}`}><div className="word-card-main"><p className="word-line"><strong className="word-en" lang="en">{word.en}</strong><span className="word-eq"> = </span><span className="word-es">{word.es}</span></p>{word.pron&&<p className="word-pron">Se pronuncia: <b>{word.pron}</b></p>}</div><Button type="button" size="icon" variant="secondary" className="word-speaker" aria-label={`Escuchar ${word.en}`} onClick={()=>speak(word.en,'en-US')}><Volume2/></Button></div>;
}
