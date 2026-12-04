import {createFileRoute} from '@tanstack/react-router';
import {z} from 'zod';
import {zodValidator} from '@tanstack/zod-adapter';
import {Practice} from '@/features/tebi/practice';
export const Route=createFileRoute('/hablar')({validateSearch:zodValidator(z.object({phrase:z.string().max(150).optional()})),head:()=>({meta:[{title:'Hablar con TEBI · Escucha y repite'},{name:'description',content:'Practica tu inglés por voz con TEBI. Diez minutos diarios a tu ritmo.'},{property:'og:title',content:'Hablar con TEBI · Escucha y repite'},{property:'og:description',content:'Habla y repite con tu compañero de inglés, sin presión.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:Practice});
