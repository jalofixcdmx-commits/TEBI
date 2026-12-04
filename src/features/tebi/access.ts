export function shouldRequestLogin(loading:boolean,hasUser:boolean):boolean {
 return !loading&&!hasUser;
}