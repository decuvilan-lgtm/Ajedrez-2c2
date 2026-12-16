import test from 'node:test';
import assert from 'node:assert/strict';
import { FriendsService } from '../src/domain/friends-service.js';

class MemoryStorage {
  constructor(value = null) { this.value = value; }
  getItem() { return this.value; }
  setItem(_key, value) { this.value = value; }
}

class FailingStorage {
  getItem() { return null; }
  setItem() { throw new Error('quota'); }
}

test('friend requests reject duplicates, empty identities and existing friends', () => {
  const service = new FriendsService(new MemoryStorage());
  assert.equal(service.sendRequest({ id: '', name: 'No ID' }), false);
  assert.equal(service.sendRequest({ id: 'p1', name: 'Mica' }), true);
  assert.equal(service.sendRequest({ id: 'p1', name: 'Mica' }), false);
  assert.equal(service.acceptRequest('p1'), true);
  assert.equal(service.isFriend('p1'), true);
  assert.equal(service.sendRequest({ id: 'p1', name: 'Mica' }), false);
});

test('accept and reject only affect the matching pending request', () => {
  const service = new FriendsService(new MemoryStorage());
  service.sendRequest({ id: 'p1', name: 'Mica', nexus: 640 });
  service.sendRequest({ id: 'p2', name: 'Alex', nexus: 900 });
  assert.equal(service.acceptRequest('missing'), false);
  assert.equal(service.rejectRequest('p2'), true);
  assert.equal(service.getPendingRequests().length, 1);
  assert.equal(service.acceptRequest('p1'), true);
  assert.deepEqual(service.getFriends().map(friend => friend.id), ['p1']);
  assert.equal(service.getPendingRequests().length, 0);
});

test('returned collections cannot mutate service state', () => {
  const service = new FriendsService(new MemoryStorage());
  service.sendRequest({ id: 'p1', name: 'Mica' });
  const requests = service.getPendingRequests();
  requests[0].name = 'corrupted';
  requests.push({ id: 'p2', name: 'Injected' });
  assert.equal(service.getPendingRequests().length, 1);
  assert.equal(service.getPendingRequests()[0].name, 'Mica');
});

test('friend data persists and is normalized when reloaded', () => {
  const storage = new MemoryStorage();
  const first = new FriendsService(storage);
  first.sendRequest({ id: 'p1', name: '  Mica  ', nexus: 99999 });
  first.acceptRequest('p1');
  const second = new FriendsService(storage);
  assert.equal(second.isFriend('p1'), true);
  assert.equal(second.getFriends()[0].name, 'Mica');
  assert.equal(second.getFriends()[0].nexus, 3000);
});

test('failed persistence rolls back a request mutation', () => {
  const service = new FriendsService(new FailingStorage());
  assert.equal(service.sendRequest({ id: 'p1', name: 'Mica' }), false);
  assert.deepEqual(service.getPendingRequests(), []);
});

test('remove friend is explicit and idempotent', () => {
  const service = new FriendsService(new MemoryStorage());
  service.sendRequest({ id: 'p1', name: 'Mica' });
  service.acceptRequest('p1');
  assert.equal(service.removeFriend('p1'), true);
  assert.equal(service.removeFriend('p1'), false);
  assert.equal(service.isFriend('p1'), false);
});
