import {createFileRoute} from '@tanstack/react-router';
import {PracticeLibrary} from '@/features/tebi/library';
export const Route=createFileRoute('/repaso')({head:()=>({meta:[{title:'Repaso · TEBI'},{name:'description',content:'Repite con TEBI las palabras y frases de ayer.'},{property:'og:title',content:'Repaso · TEBI'},{property:'og:description',content:'Vuelve a lo de ayer, hoy con más confianza.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:Review});
function Review(){return <PracticeLibrary mode="review"/>;}
