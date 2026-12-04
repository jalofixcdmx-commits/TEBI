import {beforeEach,describe,it,expect} from 'vitest';
import {getVolume,setVolume,restoreVolume} from './audio-settings';
describe('User-controlled TEBI volume',()=>{
 beforeEach(()=>{localStorage.clear();setVolume(1);});
 it('keeps the lower volume chosen by the user',()=>{setVolume(.2);expect(getVolume()).toBe(.2);restoreVolume();expect(getVolume()).toBe(.2);});
 it('keeps mute after restoring settings',()=>{setVolume(0);restoreVolume();expect(getVolume()).toBe(0);});
 it('keeps volume within the supported range',()=>{setVolume(2);expect(getVolume()).toBe(1);setVolume(-1);expect(getVolume()).toBe(0);});
});