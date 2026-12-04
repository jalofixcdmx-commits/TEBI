import {createFileRoute} from '@tanstack/react-router';
import {PracticeLibrary} from '@/features/tebi/library';
export const Route=createFileRoute('/errores')({head:()=>({meta:[{title:'Mis Errores · TEBI'},{name:'description',content:'Vuelve a practicar las palabras que se te dificultan, con TEBI y sin presión.'},{property:'og:title',content:'Mis Errores · TEBI'},{property:'og:description',content:'Cada intento es un paso. Practica a tu ritmo.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:Errors});
function Errors(){return <PracticeLibrary mode="errors"/>;}
