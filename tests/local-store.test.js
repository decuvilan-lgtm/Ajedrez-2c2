import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../src/domain/local-store.js';

class MemoryStorage {
  constructor(value = null) { this.value = value; }
  getItem() { return this.value; }
  setItem(_key, value) { this.value = value; }
}

test('profile data is normalized and returned as a copy', () => {
  const store = new LocalStore(new MemoryStorage());
  store.updateProfile('  Jugador de prueba con nombre largo  ', '♞');
  assert.equal(store.profile().name.length, 22);
  const profile = store.profile();
  profile.name = 'cambio externo';
  assert.notEqual(store.profile().name, 'cambio externo');
});

test('malformed storage falls back to safe defaults', () => {
  const store = new LocalStore(new MemoryStorage('{invalid'));
  assert.deepEqual(store.profile(), { name: 'Jugador', avatar: '♞' });
  assert.deepEqual(store.games(), []);
});

test('saved games are validated, capped and defensively copied', () => {
  const store = new LocalStore(new MemoryStorage());
  assert.equal(store.saveGame({ moves: [] }), null);
  const saved = store.saveGame({
    mode: '2c2',
    moves: [{ san: 'e4', from: 'e2', to: 'e4', seat: 'A' }]
  });
  assert.ok(saved?.id);
  saved.moves[0].san = 'modified';
  assert.equal(store.getGame(saved.id).moves[0].san, 'e4');
  for (let i = 0; i < 55; i++) {
    store.saveGame({ mode: '1c1', moves: [{ san: 'Nf3' }] });
  }
  assert.equal(store.games().length, 50);
});

test('failed writes do not discard the previous history', () => {
  const storage = {
    getItem: () => null,
    setItem: () => { throw new Error('quota'); }
  };
  const store = new LocalStore(storage);
  assert.equal(store.saveGame({ moves: [{ san: 'e4' }] }), null);
  assert.deepEqual(store.games(), []);
  assert.equal(store.updateProfile('Test', '♟'), false);
});
