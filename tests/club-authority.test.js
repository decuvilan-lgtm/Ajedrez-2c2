import test from 'node:test';
import assert from 'node:assert/strict';
import { ClubAuthority as Club, CLUB_ROLE as Role } from '../src/domain/club-authority.js';

const roster = () => [
  { id: 'king', name: 'Fundador', role: Role.FOUNDER },
  { id: 'queen', name: 'Admin', role: Role.QUEEN },
  { id: 'rook', name: 'Moderador', role: Role.ROOK },
  { id: 'pawn', name: 'Miembro', role: Role.PAWN }
];

test('role hierarchy and capabilities follow the chess rank order', () => {
  assert.ok(Club.power(Role.FOUNDER) > Club.power(Role.QUEEN));
  assert.ok(Club.power(Role.QUEEN) > Club.power(Role.ROOK));
  assert.ok(Club.power(Role.ROOK) > Club.power(Role.BISHOP));
  assert.ok(Club.power(Role.BISHOP) > Club.power(Role.KNIGHT));
  assert.ok(Club.power(Role.KNIGHT) > Club.power(Role.PAWN));
  const members = roster();
  assert.equal(Club.canManageRoles(members, 'king'), true);
  assert.equal(Club.canManageRoles(members, 'queen'), true);
  assert.equal(Club.canManageRoles(members, 'pawn'), false);
  assert.equal(Club.canInvite(members, 'rook'), true);
  assert.equal(Club.canInvite(members, 'pawn'), false);
});

test('higher ranks can assign lower ranks but cannot promote above themselves', () => {
  const members = roster();
  assert.equal(Club.canAssignRole(members, 'pawn', Role.QUEEN, 'king'), true);
  assert.equal(Club.canAssignRole(members, 'king', Role.QUEEN, 'queen'), false);
  assert.equal(Club.canAssignRole(members, 'pawn', Role.QUEEN, 'queen'), true);
  assert.equal(Club.canAssignRole(members, 'pawn', Role.FOUNDER, 'queen'), false);
  assert.equal(Club.canAssignRole(members, 'pawn', Role.QUEEN, 'pawn'), false);
  assert.equal(Club.canAssignRole(members, 'queen', Role.ROOK, 'queen'), false);
});

test('founder transfer swaps the founder rank with the recipient prior rank', () => {
  const members = roster();
  const next = Club.assignRole(members, 'queen', Role.FOUNDER, 'king');
  assert.equal(Club.roleOf(next, 'queen'), Role.FOUNDER);
  assert.equal(Club.roleOf(next, 'king'), Role.QUEEN);
  assert.equal(Club.roleOf(members, 'king'), Role.FOUNDER);
  const restored = Club.assignRole(next, 'king', Role.FOUNDER, 'queen');
  assert.equal(Club.roleOf(restored, 'king'), Role.FOUNDER);
  assert.equal(Club.roleOf(restored, 'queen'), Role.QUEEN);
});

test('staff caps are enforced when promoting members', () => {
  const members = [{ id: 'king', name: 'Founder', role: Role.FOUNDER }];
  for (let i = 0; i < 3; i++) members.push({ id: 'q' + i, name: 'Q' + i, role: Role.PAWN });
  let current = members;
  current = Club.assignRole(current, 'q0', Role.QUEEN, 'king');
  current = Club.assignRole(current, 'q1', Role.QUEEN, 'king');
  assert.equal(Club.assignRole(current, 'q2', Role.QUEEN, 'king'), null);
});

test('member removal respects rank and never permits self-removal by management action', () => {
  const members = roster();
  assert.equal(Club.canRemoveMember(members, 'pawn', 'king'), true);
  assert.equal(Club.canRemoveMember(members, 'pawn', 'queen'), true);
  assert.equal(Club.canRemoveMember(members, 'king', 'queen'), false);
  assert.equal(Club.canRemoveMember(members, 'queen', 'queen'), false);
  assert.equal(Club.removeMember(members, 'queen', 'queen'), null);
  assert.equal(Club.removeMember(members, 'pawn', 'queen').length, 3);
});

test('member list is normalized, unique and capped at 50', () => {
  const entries = Array.from({ length: 55 }, (_, i) => ({
    id: 'p' + i, name: 'Player ' + i, nexus: 5000, role: 'unknown'
  }));
  entries.push({ id: 'p0', name: 'duplicate', role: Role.FOUNDER });
  const normalized = Club.normalizeMembers(entries);
  assert.equal(normalized.length, 50);
  assert.equal(Club.roleOf(normalized, 'p0'), Role.PAWN);
  assert.equal(Club.addMember(normalized, { id: 'overflow', name: 'Overflow' }), null);
  assert.equal(Club.addMember(normalized, { id: 'p0', name: 'Duplicate' }), null);
});

test('new members always enter as pawns with bounded NEXUS', () => {
  const next = Club.addMember(roster(), { id: 'new', name: 'Nuevo', nexus: 5000 });
  assert.equal(Club.roleOf(next, 'new'), Role.PAWN);
  assert.equal(next.at(-1).nexus, 3000);
});
