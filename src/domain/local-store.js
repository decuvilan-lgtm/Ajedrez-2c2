const KEY='ajedrez2c2.web.v1';
const defaults={profile:{name:'Jugador',avatar:'♞'},games:[]};
export class LocalStore{
 constructor(){this.data=this.read();}
 read(){try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{return JSON.parse(JSON.stringify(defaults));}}
 write(){localStorage.setItem(KEY,JSON.stringify(this.data));}
 profile(){return this.data.profile;}
 updateProfile(name,avatar){this.data.profile={name:String(name||'Jugador').trim().slice(0,22)||'Jugador',avatar:avatar||'♞'};this.write();}
 saveGame(game){if(!game?.moves?.length)return null;const id=globalThis.crypto?.randomUUID?.()||String(Date.now());const item={id,date:new Date().toISOString(),mode:game.mode,result:game.result||null,moves:game.moves.slice(),players:game.players||{white:'Equipo claro',black:'Equipo oscuro'}};this.data.games.unshift(item);this.data.games=this.data.games.slice(0,50);this.write();return item;}
 games(){return this.data.games;}
 getGame(id){return this.data.games.find(x=>x.id===id)||null;}
}
