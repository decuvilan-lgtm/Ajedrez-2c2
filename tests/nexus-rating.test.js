import test from 'node:test';
import assert from 'node:assert/strict';
import { NexusRating as Nexus } from '../src/domain/nexus-rating.js';

test('NEXUS uses separate solo and pair states with bounded ratings', () => {
  assert.equal(Nexus.VERSION, 2);
  assert.equal(Nexus.expectedScore(1000, 1000), 0.5);
  assert.ok(Nexus.ratingDelta(1000, 1300, 'win', 320, 1) >
    Nexus.ratingDelta(1000, 700, 'win', 320, 1));
  assert.equal(Nexus.makeNewPair(1000).pair_uncertainty, Nexus.INITIAL_UNCERTAINTY);
});

test('player state learns from results without mutating its input', () => {
  const state = Nexus.createPlayerState(1000, 100);
  const updated = Nexus.updatePlayer(state, 1300, 'win', 1000);
  assert.ok(updated.rating > 1000);
  assert.ok(updated.uncertainty < Nexus.INITIAL_UNCERTAINTY);
  assert.ok(updated.volatility >= Nexus.MIN_VOLATILITY);
  assert.ok(updated.confidence > 0);
  assert.equal(state.rating, 1000);
  assert.equal(state.last_activity_at, 100);
});

test('player inactivity restores uncertainty and decays form, not rating', () => {
  const state = { rating: 1400, uncertainty: 70, form: 1, last_activity_at: 1000 };
  const updated = Nexus.applyInactivity(state, 1000 + 86400 * 180);
  assert.ok(updated.uncertainty > 70);
  assert.ok(updated.form < 0.1);
  assert.equal(updated.rating, 1400);
});

test('pair strength and synergy learn independently and stay bounded', () => {
  let pair = Nexus.makeNewPair(1000, 1000);
  for (let i = 0; i < 5; i++) {
    pair.games += 1;
    pair = Nexus.updatePair(pair, 1000, 'win', 1000, 2000 + i);
  }
  assert.ok(pair.pair_strength > 1000);
  assert.ok(Math.abs(pair.pair_effect) <= Nexus.PAIR_EFFECT_LIMIT);
  assert.ok(pair.pair_uncertainty < Nexus.INITIAL_UNCERTAINTY);
});

test('pair inactivity decays synergy and increases uncertainty', () => {
  const pair = Nexus.makeNewPair(1000, 1);
  pair.pair_effect = 80;
  pair.pair_uncertainty = 70;
  const updated = Nexus.applyPairInactivity(pair, 1 + 90 * 86400);
  assert.ok(updated.pair_uncertainty > 70);
  assert.ok(Math.abs(updated.pair_effect) < 80);
  assert.equal(pair.pair_effect, 80);
});

test('partner changes use distinct canonical pair records', () => {
  const ab = Nexus.canonicalPairKey('player-a', 'player-b');
  const ba = Nexus.canonicalPairKey('player-b', 'player-a');
  const ac = Nexus.canonicalPairKey('player-a', 'player-c');
  assert.equal(ab, ba);
  assert.notEqual(ab, ac);
  assert.equal(Nexus.canonicalPairKey('same', 'same'), '');
  assert.equal(Nexus.seedPairStrength(1400, 1000), 1200);
});

test('invalid outcomes do not change player or pair records', () => {
  const player = Nexus.createPlayerState(1000, 10);
  const pair = Nexus.makeNewPair(1000, 10);
  assert.deepEqual(Nexus.updatePlayer(player, 1000, 'unknown', 100), player);
  assert.deepEqual(Nexus.updatePair(pair, 1000, 'unknown', 1000, 100), pair);
});
