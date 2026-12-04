import {describe,it,expect} from 'vitest';
import {consumeTime,nextLevel,remaining,mergeSnapshots,freshSnapshot,weeklyAttempts,streak,SILENCE_SECONDS,type Attempt} from './rules';
const attempts=(count:number,level=1):Attempt[]=>Array.from({length:count},(_,i)=>({phrase:`word ${i}`,correct:true,silence:2,retries:1,date:'2026-11-28',level}));
describe('TEBI practice rules',()=>{
 it('requests another attempt after exactly three seconds without voice',()=>expect(SILENCE_SECONDS).toBe(3));
 it('offers exactly 10 minutes daily',()=>expect(remaining(0)).toBe('10:00'));
 it('only counts detected user voice',()=>{expect(consumeTime(10,5,true,false,true,true)).toBe(15);expect(consumeTime(10,5,false,false,true,true)).toBe(10);});
 it('pauses while TEBI speaks',()=>expect(consumeTime(10,5,true,true,true,true)).toBe(10));
 it('pauses offline',()=>expect(consumeTime(10,5,true,false,false,true)).toBe(10));
 it('pauses in background',()=>expect(consumeTime(10,5,true,false,true,false)).toBe(10));
 it('never consumes more than 600 seconds',()=>expect(consumeTime(599,5,true,false,true,true)).toBe(600));
 it('requires 15 words and 3 completed consecutive days for level 2',()=>{expect(nextLevel(1,attempts(15),3)).toBe(2);expect(nextLevel(1,attempts(14),3)).toBe(1);expect(nextLevel(1,attempts(15),2)).toBe(1);});
 it('requires ten words with no more than two retries',()=>expect(nextLevel(1,attempts(15).map(x=>({...x,retries:3})),3)).toBe(1));
 it('requires twenty phrases and five days for level 3',()=>{expect(nextLevel(2,attempts(20,2),5)).toBe(3);expect(nextLevel(2,attempts(19,2),5)).toBe(2);expect(nextLevel(2,attempts(20,2),4)).toBe(2);});
 it('preserves spent voice time on recovery',()=>{const s=freshSnapshot();expect(mergeSnapshots({...s,seconds:120},{...s,seconds:80}).seconds).toBe(120);});
 it('uses attempts from the same week only',()=>expect(weeklyAttempts([{...attempts(1)[0],phrase:'cat',correct:true,silence:0,retries:0,level:1,date:'2026-11-20'}],'2026-11-28')).toHaveLength(0));
 it('counts full 10-minute consecutive days',()=>{expect(streak([{date:'2026-11-27',seconds:600},{date:'2026-11-28',seconds:600}],'2026-11-28')).toBe(2);expect(streak([{date:'2026-11-28',seconds:599}],'2026-11-28')).toBe(0);});
});
