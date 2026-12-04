import {useEffect,useState,useSyncExternalStore} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Popover,PopoverContent,PopoverTrigger} from '@/components/ui/popover';
import {getVolume,restoreVolume,setVolume,subscribeVolume} from './audio-settings';

export function VolumeControl(){
 const volume=useSyncExternalStore(subscribeVolume,getVolume,()=>1);
 const [open,setOpen]=useState(false);
 useEffect(()=>{restoreVolume();},[]);
 return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label="Volumen" title="Volumen">{volume===0?<VolumeX/>:<Volume2/>}</Button></PopoverTrigger><PopoverContent className="volume-panel" align="end"><label htmlFor="tebi-volume">Volumen <output>{Math.round(volume*100)}%</output></label><input id="tebi-volume" aria-label="Volumen de TEBI" type="range" min="0" max="100" step="1" value={Math.round(volume*100)} onChange={event=>setVolume(Number(event.target.value)/100)}/></PopoverContent></Popover>;
}