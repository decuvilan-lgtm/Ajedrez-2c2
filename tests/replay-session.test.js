import test from 'node:test';
import assert from 'node:assert/strict';
import { ReplaySession } from '../src/domain/replay-session.js';

class FakeChess {
  constructor(fen = 'position:0') {
    this.index = Number(String(fen).split(':')[1] || 0);
    this.turnColor = this.index % 2 ? 'b' : 'w';
  }
  fen() { return 'position:' + this.index; }
  move(move) {
    if (move === 'INVALID') return null;
    this.index += 1;
    this.turnColor = this.index % 2 ? 'b' : 'w';
    return {
      san: typeof move === 'string' ? move : move.san || 'move',
      from: 'e2', to: 'e4', color: this.index % 2 ? 'w' : 'b'
    };
  }
}

test('replay builds positions without mutating the saved record', () => {
  const record = { moves: [{ san: 'e4' }, { san: 'e5' }, { san: 'Nf3' }] };
  const session = new ReplaySession(FakeChess, record);
  assert.equal(session.length, 3);
  assert.equal(session.cursor, 0);
  assert.equal(session.game.fen(), 'position:0');
  assert.equal(record.moves.length, 3);
});

test('previous, next, first and last navigate deterministically', () => {
  const session = new ReplaySession(FakeChess, { moves: [{ san: 'e4' }, { san: 'e5' }] });
  assert.equal(session.next().fen, 'position:1');
  assert.equal(session.next().fen, 'position:2');
  assert.equal(session.next().fen, 'position:2');
  assert.equal(session.previous().fen, 'position:1');
  assert.equal(session.first().fen, 'position:0');
  assert.equal(session.last().fen, 'position:2');
});

test('seek clamps invalid cursor values', () => {
  const session = new ReplaySession(FakeChess, { moves: [{ san: 'e4' }] });
  assert.equal(session.seek(-10).cursor, 0);
  assert.equal(session.seek(99).cursor, 1);
  assert.equal(session.seek('not-a-number').cursor, 0);
});

test('invalid saved notation truncates replay safely', () => {
  const session = new ReplaySession(FakeChess, { moves: [{ san: 'e4' }, { san: 'INVALID' }, { san: 'e5' }] });
  assert.equal(session.length, 1);
  assert.equal(session.last().fen, 'position:1');
});

test('invalid constructor inputs fail clearly', () => {
  assert.throws(() => new ReplaySession(null, { moves: [] }), /Chess.js/);
  assert.throws(() => new ReplaySession(FakeChess, null), /record/);
});
