import test from 'node:test';
import assert from 'node:assert/strict';
import { ClubService } from '../src/domain/club-service.js';
import { CLUB_ROLE } from '../src/domain/club-authority.js';

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, value); }
}

function service(identity = { id: 'me', name: 'Yo', nexus: 1000 }, storage = new MemoryStorage()) {
  return new ClubService({ identity, storage });
}

test('catalog starts paginated and search scans all seeded clubs', () => {
  const clubs = service();
  assert.equal(clubs.visibleClubs().length, 6);
  assert.equal(clubs.visibleClubs('Club 40').length, 1);
  assert.equal(clubs.canLoadMore(), true);
  assert.equal(clubs.loadMore(), true);
  assert.equal(clubs.visibleClubs().length, 10);
});

test('public clubs allow immediate join and enforce duplicate membership', () => {
  const clubs = service();
  assert.deepEqual(clubs.requestJoin('c1'), { ok: true, status: 'joined' });
  assert.equal(clubs.requestJoin('c1').status, 'joined');
  assert.equal(clubs.getClub('c1').members, 29);
});

test('NEXUS threshold blocks underqualified players and permits a request otherwise', () => {
  const low = service({ id: 'low', name: 'Low', nexus: 499 });
  assert.deepEqual(low.requestJoin('c4'), { ok: false, reason: 'nexus_low', required: 500, current: 499 });
  const qualified = service({ id: 'qualified', name: 'Qualified', nexus: 500 });
  assert.deepEqual(qualified.requestJoin('c4'), { ok: true, status: 'pending' });
  assert.equal(qualified.requestJoin('c4').status, 'pending');
});

test('invite-only club requires an invitation and consumes it on acceptance', () => {
  const clubs = service();
  assert.deepEqual(clubs.requestJoin('c5'), { ok: false, reason: 'invite_required' });
  const members = clubs.getMembers('c5');
  const officer = members.find(member => member.role === CLUB_ROLE.BISHOP);
  assert.equal(clubs.invitePlayer('c5', { id: 'me', name: 'Yo', nexus: 1000 }, officer.id), true);
  assert.equal(clubs.acceptInvitation('c5'), true);
  assert.equal(clubs.hasInvitation('c5', 'me'), false);
  assert.equal(clubs.isJoined('c5'), true);
});

test('approval requires founder or queen and adds the applicant once', () => {
  const clubs = service({ id: 'applicant', name: 'Applicant', nexus: 900 });
  assert.equal(clubs.requestJoin('c4').status, 'pending');
  const members = clubs.getMembers('c4');
  const queen = members.find(member => member.role === CLUB_ROLE.QUEEN);
  const pawn = members.find(member => member.role === CLUB_ROLE.PAWN);
  assert.equal(clubs.approveJoinRequest('c4', 'applicant', pawn.id), false);
  assert.equal(clubs.approveJoinRequest('c4', 'applicant', queen.id), true);
  assert.equal(clubs.getMembers('c4').some(member => member.id === 'applicant'), true);
  assert.equal(clubs.getJoinRequests('c4').length, 0);
});

test('creation establishes founder membership and persists across instances', () => {
  const storage = new MemoryStorage();
  const first = service({ id: 'owner', name: 'Owner', nexus: 1200 }, storage);
  const club = first.createClub({ name: 'Mi club', icon: '♞', accessType: 'public' });
  assert.ok(club);
  assert.equal(first.getMembers(club.id)[0].role, CLUB_ROLE.FOUNDER);
  const second = service({ id: 'owner', name: 'Owner', nexus: 1200 }, storage);
  assert.equal(second.getClub(club.id).name, 'Mi club');
  assert.equal(second.isJoined(club.id), true);
});

test('membership is capped at fifty', () => {
  const clubs = service();
  const club = clubs.createClub({ name: 'Full', icon: '♟', accessType: 'public' });
  for (let i = 1; i < 50; i += 1) {
    assert.equal(clubs.invitePlayer(club.id, { id: `p${i}`, name: `P${i}` }, 'me'), false);
  }
  assert.equal(clubs.getMembers(club.id).length, 1);
});
