import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchController } from '../src/domain/match-controller.js';

class FakeChess {
  constructor() {
    this.active = 'w';
    this.moves = [];
    this.mate = false;
    this.draw = false;
  }
  turn() { return this.active; }
  move({ from, to }) {
    if (!from || !to || from === to) return null;
    const color = this.active;
    this.moves.push({ from, to, color, previous: this.active, mate: this.mate, draw: this.draw });
    this.active = color === 'w' ? 'b' : 'w';
    if (to === 'h8') this.mate = true;
    return { from, to, color, san: from + to };
  }
  undo() {
    const previous = this.moves.pop();
    if (!previous) return null;
    this.active = previous.previous;
    this.mate = previous.mate;
    this.draw = previous.draw;
    return previous;
  }
  game_over() { return this.mate || this.draw; }
  in_checkmate() { return this.mate; }
  in_draw() { return this.draw; }
  in_stalemate() { return false; }
  in_check() { return false; }
  fen() { return this.active + ':' + this.moves.length; }
}

test('2C2 turns rotate A, B, C, D in team order', () => {
  const match = new MatchController(FakeChess, '2c2', 10);
  assert.equal(match.seat(), 'A');
  match.move('e2', 'e4');
  assert.equal(match.seat(), 'B');
  match.move('e7', 'e5');
  assert.equal(match.seat(), 'C');
  match.move('g1', 'f3');
  assert.equal(match.seat(), 'D');
});

test('undo restores both team clocks and resets the tick baseline', () => {
  const originalNow = Date.now;
  let now = 1000;
  Date.now = () => now;
  try {
    const match = new MatchController(FakeChess, '1c1', 10);
    now = 2500;
    match.move('e2', 'e4');
    assert.equal(match.times.white, 598.5);
    now = 5000;
    match.tick();
    assert.ok(match.times.black < 600);
    now = 7000;
    assert.equal(match.undo(), true);
    assert.equal(match.times.white, 598.5);
    assert.equal(match.times.black, 600);
    assert.equal(match.seat(), 'A');
  } finally {
    Date.now = originalNow;
  }
});

test('a 2C2 draw needs consent from all four seats', () => {
  const match = new MatchController(FakeChess, '2c2', 10);
  match.offerDraw();
  assert.equal(match.result, null);
  match.move('e2', 'e4');
  match.offerDraw();
  assert.equal(match.result, null);
  match.move('e7', 'e5');
  match.offerDraw();
  assert.equal(match.result, null);
  match.move('g1', 'f3');
  match.offerDraw();
  assert.deepEqual(match.result, { winner: null, reason: 'Tablas por acuerdo' });
});

test('checkmate produces a result with the correct winning team', () => {
  const match = new MatchController(FakeChess, '1c1', 10);
  match.move('e2', 'h8');
  assert.deepEqual(match.result, { winner: 'white', reason: 'Jaque mate' });
  assert.equal(match.running, false);
});

test('read-only replay controllers reject live actions', () => {
  const match = new MatchController(FakeChess, '2c2', 10);
  match.readOnly = true;
  assert.equal(match.move('e2', 'e4'), false);
  assert.equal(match.sendChat('hello'), false);
  assert.equal(match.resign(), false);
  assert.equal(match.log.length, 0);
});
