export class MatchController extends EventTarget {
  constructor(Chess, mode='2c2', minutes=10) { super(); this.Chess=Chess; this.mode=mode; this.minutes=minutes; this.reset(); }
  reset(){ this.game=new this.Chess(); this.seatMoves={white:0,black:0}; this.times={white:this.minutes*60,black:this.minutes*60}; this.running=true; this.lastTick=Date.now(); this.log=[]; this.chat=[]; this.suggestion=null; this.question=null; this.swap=null; this.draw={white:false,black:false}; this.emit(); }
  emit(){this.dispatchEvent(new Event('change'));}
  team(){return this.game.turn()==='w'?'white':'black';}
  seat(){const t=this.team(); return this.mode==='2c2' ? (t==='white'?(this.seatMoves[t]%2===0?'A':'C'):(this.seatMoves[t]%2===0?'B':'D')) : (t==='white'?'A':'B');}
  playerName(id){return ({A:'Jugador A',B:'Jugador B',C:'Jugador C',D:'Jugador D'})[id]||id;}
  tick(){if(!this.running||this.game.game_over())return;const now=Date.now(),delta=(now-this.lastTick)/1000;this.lastTick=now;this.times[this.team()]=Math.max(0,this.times[this.team()]-delta);if(this.times[this.team()]===0){this.running=false;this.result={winner:this.team()==='white'?'black':'white',reason:'Tiempo agotado'};}this.emit();}
  move(from,to){if(!this.running)return false;const actor=this.seat();const m=this.game.move({from,to,promotion:'q'});if(!m)return false;this.seatMoves[m.color==='w'?'white':'black']++;this.log.push({san:m.san,from:m.from,to:m.to,color:m.color,seat:actor,fen:this.game.fen()});this.lastTick=Date.now();if(this.game.game_over())this.running=false;this.emit();return true;}
  undo(){if(!this.log.length)return;this.game.undo();const m=this.log.pop();this.seatMoves[m.color==='w'?'white':'black']=Math.max(0,this.seatMoves[m.color==='w'?'white':'black']-1);this.running=true;this.result=null;this.emit();}
  suggest(text){const now=Date.now();if(now-this.lastSuggestion<2000)return false;this.lastSuggestion=now;this.suggestion={seat:this.seat(),text,at:now};this.emit();return true;}
  question(text){const now=Date.now();if(now-this.lastQuestion<2000)return false;this.lastQuestion=now;this.question={seat:this.seat(),text,at:now};this.emit();return true;}
  swapSeats(){if(this.mode!=='2c2')return;this.swap={seat:this.seat(),at:Date.now(),status:'propuesta'};this.emit();}
  sendChat(text){if(text.trim()){this.chat.push({seat:this.seat(),text:text.trim(),at:Date.now()});this.emit();}}
  offerDraw(){const t=this.team();this.draw[t]=true;if(this.draw.white&&this.draw.black){this.running=false;this.result={winner:null,reason:'Tablas por acuerdo'};}this.emit();}
  resign(){this.running=false;this.result={winner:this.team()==='white'?'black':'white',reason:'Rendición'};this.emit();}
  status(){if(this.result)return this.result.reason+(this.result.winner?' · Gana equipo '+(this.result.winner==='white'?'claro':'oscuro'):'');if(this.game.in_checkmate())return 'Jaque mate';if(this.game.in_stalemate())return 'Tablas por ahogado';if(this.game.in_draw())return 'Tablas';if(this.game.in_check())return '¡Jaque!';return 'Turno de '+(this.team()==='white'?'las blancas':'las negras');}
}
