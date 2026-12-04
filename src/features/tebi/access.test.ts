import {describe,it,expect} from 'vitest';
import {shouldRequestLogin} from './access';
describe('TEBI session access',()=>{
 it('does not request login while recovering a saved session',()=>expect(shouldRequestLogin(true,false)).toBe(false));
 it('does not request login again for a signed-in user',()=>expect(shouldRequestLogin(false,true)).toBe(false));
 it('requests initial login only when there is no session',()=>expect(shouldRequestLogin(false,false)).toBe(true));
});