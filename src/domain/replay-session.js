/**
 * ReplaySession
 * Reconstructs a saved game independently from the live match controller.
 * The cursor is a half-move index: 0 is the initial position.
 */
export class ReplaySession {
  constructor(Chess, record) {
    if (typeof Chess !== 'function') throw new TypeError('Chess.js is required');
    if (!record || !Array.isArray(record.moves)) throw new TypeError('Invalid replay record');
    this.Chess = Chess;
    this.record = record;
    this.cursor = 0;
    this.game = new Chess();
    this.positions = [this.game.fen()];
    this.moves = [];
    this._build();
  }

  _build() {
    for (const saved of this.record.moves) {
      const move = this.game.move(saved.san || {
        from: saved.from,
        to: saved.to,
        promotion: saved.promotion || 'q'
      }, { sloppy: true });
      if (!move) break;
      this.moves.push({
        san: move.san,
        from: move.from,
        to: move.to,
        color: move.color,
        seat: saved.seat || null,
        fen: this.game.fen()
      });
      this.positions.push(this.game.fen());
    }
    this.game = new this.Chess();
  }

  get length() { return this.moves.length; }
  get atStart() { return this.cursor === 0; }
  get atEnd() { return this.cursor === this.length; }
  currentMove() { return this.cursor ? this.moves[this.cursor - 1] : null; }

  seek(index) {
    const target = Math.max(0, Math.min(this.length, Math.trunc(Number(index) || 0)));
    this.game = new this.Chess(this.positions[target]);
    this.cursor = target;
    return this.snapshot();
  }

  previous() { return this.seek(this.cursor - 1); }
  next() { return this.seek(this.cursor + 1); }
  first() { return this.seek(0); }
  last() { return this.seek(this.length); }

  snapshot() {
    return {
      cursor: this.cursor,
      length: this.length,
      move: this.currentMove(),
      fen: this.game.fen(),
      game: this.game
    };
  }
}
