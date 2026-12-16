import test from 'node:test';
import assert from 'node:assert/strict';
import { TeamControlPolicy, CONNECTION } from '../src/domain/team-control-policy.js';

test('team registration rejects invalid or duplicate identities', () => {
  const policy = new TeamControlPolicy();
  assert.equal(policy.registerTeam('', 'a', 'b'), false);
  assert.equal(policy.registerTeam('light', 'a', 'a'), false);
  assert.equal(policy.registerTeam('light', 'a', 'b'), true);
  assert.equal(policy.registerTeam('dark', 'b', 'c'), false);
  assert.equal(policy.registerTeam('light', 'c', 'd'), false);
});

test('seat delegation only starts after confirmed partner disconnect', () => {
  const policy = new TeamControlPolicy();
  policy.registerTeam('light', 'a', 'c');
  policy.registerTeam('dark', 'b', 'd');
  assert.equal(policy.canControlSeat('a', 'a'), true);
  assert.equal(policy.canControlSeat('a', 'c'), false);
  assert.equal(policy.setPlayerStatus('c', CONNECTION.GRACE), true);
  assert.equal(policy.canControlSeat('a', 'c'), false);
  assert.equal(policy.setPlayerStatus('c', CONNECTION.DISCONNECTED), true);
  assert.equal(policy.canControlSeat('a', 'c'), true);
  assert.equal(policy.canControlSeat('b', 'c'), false);
});

test('stale grace events cannot reverse a confirmed disconnect', () => {
  const policy = new TeamControlPolicy();
  policy.registerTeam('light', 'a', 'c');
  policy.setPlayerStatus('c', CONNECTION.DISCONNECTED);
  assert.equal(policy.setPlayerStatus('c', CONNECTION.GRACE), false);
  assert.equal(policy.canControlSeat('a', 'c'), true);
});

test('draw and resignation permissions respect partner and terminal state', () => {
  const policy = new TeamControlPolicy();
  policy.registerTeam('light', 'a', 'c');
  assert.equal(policy.canRequestDraw('a'), true);
  assert.equal(policy.partnerApprovalRequiredForDraw('a'), true);
  assert.equal(policy.canResignTeam('a'), true);
  policy.setPlayerStatus('c', CONNECTION.DISCONNECTED);
  assert.equal(policy.partnerApprovalRequiredForDraw('a'), false);
  assert.equal(policy.setMatchTerminal('match-1'), true);
  assert.equal(policy.setMatchTerminal('match-1'), false);
  assert.equal(policy.canRequestDraw('a', 'match-1'), false);
  assert.equal(policy.canResignTeam('a', 'match-1'), false);
});

test('reconnection restores own seat and revokes delegated control', () => {
  const policy = new TeamControlPolicy();
  policy.registerTeam('light', 'a', 'c');
  policy.setPlayerStatus('c', CONNECTION.DISCONNECTED);
  assert.equal(policy.canControlSeat('a', 'c'), true);
  assert.equal(policy.setPlayerStatus('c', CONNECTION.CONNECTED), true);
  assert.equal(policy.canControlSeat('c', 'c'), true);
  assert.equal(policy.canControlSeat('a', 'c'), false);
  assert.equal(policy.partnerOf('a'), 'c');
  assert.equal(policy.partnerOf('unknown'), '');
});
