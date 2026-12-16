/**
 * MatchController
 * Owns the local match state. It has no DOM or network dependencies.
 * Online authority, player authentication and synchronization belong in adapters.
 */
export class MatchController extends EventTarget {
  constructor(Chess, mode = '2c2', minutes = 10) {
    super();
    this.Chess = Chess;
    this.mode = mode;
    this.minutes = minutes;
    this.reset();
  }

  reset() {
    this.game = new this.Chess();
    this.seatMoves = { white: 0, black: 0 };
    this.times = { white: this.minutes * 60, black: this.minutes * 60 };
    this.running = true;
    this.readOnly = false;
    this.lastTick = Date.now();
    this.lastSuggestion = 0;
    this.lastQuestion = 0;
    this.log = [];
    this.chat = [];
    this.suggestion = null;
    this.question = null;
    this.swap = null;
    this.draw = { requestedBy: null, votes: [] };
    this.result = null;
    this.emit();
  }

  emit() {
    this.dispatchEvent(new Event('change'));
  }

  team() {
    return this.game.turn() === 'w' ? 'white' : 'black';
  }

  seat() {
    const team = this.team();
    if (this.mode !== '2c2') return team === 'white' ? 'A' : 'B';
    const order = team === 'white' ? ['A', 'C'] : ['B', 'D'];
    return order[this.seatMoves[team] % order.length];
  }

  playerName(id) {
    return ({ A: 'Jugador A', B: 'Jugador B', C: 'Jugador C', D: 'Jugador D' })[id] || id;
  }

  tick() {
    if (!this.running || this.game.game_over()) return;
    const now = Date.now();
    const elapsed = Math.max(0, (now - this.lastTick) / 1000);
    this.lastTick = now;
    const activeTeam = this.team();
    this.times[activeTeam] = Math.max(0, this.times[activeTeam] - elapsed);

    if (this.times[activeTeam] === 0) {
      this.running = false;
      this.result = {
        winner: activeTeam === 'white' ? 'black' : 'white',
        reason: 'Tiempo agotado'
      };
    }
    this.emit();
  }

  move(from, to) {
    if (!this.running || this.readOnly) return false;
    this.tick();
    if (!this.running) return false;

    const actor = this.seat();
    const clocksBefore = { ...this.times };
    const move = this.game.move({ from, to, promotion: 'q' });
    if (!move) return false;

    const color = move.color === 'w' ? 'white' : 'black';
    this.seatMoves[color] += 1;
    this.log.push({
      san: move.san,
      from: move.from,
      to: move.to,
      color: move.color,
      seat: actor,
      fen: this.game.fen(),
      clocksBefore
    });

    this._finishIfRulesEndedMatch();
    this.lastTick = Date.now();
    this.emit();
    return true;
  }

  _finishIfRulesEndedMatch() {
    if (this.game.in_checkmate()) {
      const loser = this.team();
      this.running = false;
      this.result = {
        winner: loser === 'white' ? 'black' : 'white',
        reason: 'Jaque mate'
      };
    } else if (this.game.in_draw()) {
      this.running = false;
      this.result = { winner: null, reason: 'Tablas por reglas' };
    }
  }

  undo() {
    if (this.readOnly || !this.log.length) return false;
    const entry = this.log.pop();
    this.game.undo();
    const color = entry.color === 'w' ? 'white' : 'black';
    this.seatMoves[color] = Math.max(0, this.seatMoves[color] - 1);
    this.times = { ...entry.clocksBefore };
    this.running = true;
    this.result = null;
    this.lastTick = Date.now();
    this.emit();
    return true;
  }

  suggest(text) {
    const now = Date.now();
    if (now - this.lastSuggestion < 2000) return false;
    this.lastSuggestion = now;
    this.suggestion = { seat: this.seat(), text: String(text).trim(), at: now };
    this.emit();
    return true;
  }

  question(text) {
    const now = Date.now();
    if (now - this.lastQuestion < 2000) return false;
    this.lastQuestion = now;
    this.question = { seat: this.seat(), text: String(text).trim(), at: now };
    this.emit();
    return true;
  }

  swapSeats() {
    if (this.mode !== '2c2' || this.readOnly) return false;
    this.swap = { seat: this.seat(), at: Date.now(), status: 'propuesta' };
    this.emit();
    return true;
  }

  sendChat(text) {
    const message = String(text || '').trim().slice(0, 160);
    if (!message || this.readOnly) return false;
    this.chat.push({ seat: this.seat(), text: message, at: Date.now() });
    this.chat = this.chat.slice(-100);
    this.emit();
    return true;
  }

  offerDraw() {
    if (!this.running || this.readOnly) return false;
    const currentSeat = this.seat();

    if (!this.draw.requestedBy) {
      this.draw = { requestedBy: currentSeat, votes: [currentSeat] };
      this.emit();
      return true;
    }

    if (this.draw.votes.includes(currentSeat)) return false;
    this.draw.votes.push(currentSeat);
    const requiredSeats = this.mode === '2c2' ? ['A', 'B', 'C', 'D'] : ['A', 'B'];
    if (requiredSeats.every(seat => this.draw.votes.includes(seat))) {
      this.running = false;
      this.result = { winner: null, reason: 'Tablas por acuerdo' };
    }
    this.emit();
    return true;
  }

  resign() {
    if (!this.running || this.readOnly) return false;
    const resigningTeam = this.team();
    this.running = false;
    this.result = {
      winner: resigningTeam === 'white' ? 'black' : 'white',
      reason: 'Rendición'
    };
    this.emit();
    return true;
  }

  status() {
    if (this.result) {
      return this.result.reason + (this.result.winner
        ? ' · Gana equipo ' + (this.result.winner === 'white' ? 'claro' : 'oscuro')
        : '');
    }
    if (this.game.in_checkmate()) return 'Jaque mate';
    if (this.game.in_stalemate()) return 'Tablas por ahogado';
    if (this.game.in_draw()) return 'Tablas';
    if (this.game.in_check()) return '¡Jaque!';
    if (this.draw.requestedBy) return 'Oferta de tablas pendiente · ' + this.draw.votes.length + ' votos';
    return 'Turno de ' + (this.team() === 'white' ? 'las blancas' : 'las negras');
  }
}
