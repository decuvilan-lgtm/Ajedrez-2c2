import test from 'node:test';
import assert from 'node:assert/strict';
import { ClubChatService } from '../src/domain/club-chat-service.js';

function chat() { return new ClubChatService({ identity: { id: 'host', name: 'Host' } }); }

test('chat rejects empty entries and keeps only the newest eighty messages', () => {
  const service = chat();
  assert.equal(service.sendMessage('club', 'Host', '  '), false);
  for (let i = 0; i < 85; i += 1) service.sendMessage('club', 'Host', `m${i}`);
  assert.equal(service.getMessages('club').length, 80);
  assert.equal(service.getMessages('club')[0].text, 'm5');
});

test('emotes are structured chat entries', () => {
  const service = chat();
  assert.equal(service.sendEmote('club', 'Host', 'laugh'), true);
  assert.deepEqual(service.getMessages('club')[0], {
    author: 'Host', icon: '♟', text: '', kind: 'emote', emote_id: 'laugh'
  });
});

test('1c1 challenge becomes a friendly, non-competitive match after one acceptance', () => {
  const service = chat();
  const challenge = service.createChallenge('club', '1c1');
  assert.equal(challenge.affects_nexus, false);
  assert.equal(service.acceptChallenge('club', challenge.id, 'guest'), true);
  const match = service.getWatchableMatches('club')[0];
  assert.equal(match.mode, '1c1');
  assert.equal(match.status, 'live');
  assert.equal(match.competitive, false);
  assert.deepEqual(match.slot_teams, [0, 1, -1, -1]);
});

test('2c2 challenge requires four slots and a two-versus-two side allocation', () => {
  const service = chat();
  const challenge = service.createChallenge('club', '2c2');
  assert.equal(service.acceptChallenge('club', challenge.id, 'p2'), true);
  assert.equal(service.acceptChallenge('club', challenge.id, 'p3'), true);
  assert.equal(service.acceptChallenge('club', challenge.id, 'p4'), true);
  assert.equal(service.getWatchableMatches('club').length, 0);
  assert.equal(service.chooseChallengeSide('club', challenge.id, 0), true);
  assert.equal(service.availableTeamSlots(challenge).white, 1);
  assert.equal(service.chooseChallengeSide('club', challenge.id, 1, 'p2'), false);
  assert.equal(service.chooseChallengeSide('club', challenge.id, 1), true);
  assert.equal(service.getWatchableMatches('club').length, 1);
});

test('challenge sender can cancel, and finished matches retain replay data', () => {
  const service = chat();
  const cancelled = service.createChallenge('club', '1c1');
  assert.equal(service.cancelChallenge('club', cancelled.id), true);
  const challenge = service.createChallenge('club2', '1c1');
  service.acceptChallenge('club2', challenge.id, 'guest');
  const match = service.getWatchableMatches('club2')[0];
  assert.equal(service.finishFriendlyMatch('club2', match.id, 0, 24, { pgn: '1. e4 e5' }), true);
  assert.equal(service.getMatch('club2', match.id).status, 'finished');
  assert.deepEqual(service.getMatch('club2', match.id).replay_data, { pgn: '1. e4 e5' });
});
