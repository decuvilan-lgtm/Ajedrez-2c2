/**
 * ClubAuthority
 * Pure club membership/role policy ported from the Godot club domain.
 * Persistence and authenticated identity must be supplied by a server adapter.
 */
export const CLUB_ROLE = Object.freeze({
  FOUNDER: 'rey',
  QUEEN: 'dama',
  ROOK: 'torre',
  BISHOP: 'alfil',
  KNIGHT: 'caballo',
  PAWN: 'peon'
});

const POWER = Object.freeze({
  [CLUB_ROLE.PAWN]: 0,
  [CLUB_ROLE.KNIGHT]: 1,
  [CLUB_ROLE.BISHOP]: 2,
  [CLUB_ROLE.ROOK]: 3,
  [CLUB_ROLE.QUEEN]: 4,
  [CLUB_ROLE.FOUNDER]: 5
});

const STAFF_CAPS = Object.freeze({
  [CLUB_ROLE.QUEEN]: 2,
  [CLUB_ROLE.ROOK]: 3,
  [CLUB_ROLE.BISHOP]: 5,
  [CLUB_ROLE.KNIGHT]: 9
});

export class ClubAuthority {
  static MAX_MEMBERS = 50;

  static power(role) {
    return POWER[role] ?? -1;
  }

  static normalizeMembers(members) {
    if (!Array.isArray(members)) return [];
    const seen = new Set();
    return members.filter(member => {
      if (!member || typeof member !== 'object') return false;
      const id = String(member.id || '').trim();
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    }).slice(0, this.MAX_MEMBERS).map(member => ({
      ...member,
      id: String(member.id).trim(),
      role: POWER[member.role] === undefined ? CLUB_ROLE.PAWN : member.role
    }));
  }

  static member(members, id) {
    const target = String(id || '').trim();
    return members.find(member => String(member.id) === target) || null;
  }

  static roleOf(members, id) {
    return this.member(members, id)?.role || CLUB_ROLE.PAWN;
  }

  static canManageRoles(members, actorId) {
    return this.power(this.roleOf(members, actorId)) >= this.power(CLUB_ROLE.QUEEN);
  }

  static canApproveRequests(members, actorId) {
    return this.canManageRoles(members, actorId);
  }

  static canInvite(members, actorId) {
    return this.power(this.roleOf(members, actorId)) >= this.power(CLUB_ROLE.BISHOP);
  }

  static canManageMember(members, targetId, actorId) {
    const actor = String(actorId || '').trim();
    const target = String(targetId || '').trim();
    if (!actor || !target || actor === target) return false;
    const actorPower = this.power(this.roleOf(members, actor));
    const targetPower = this.power(this.roleOf(members, target));
    return actorPower >= this.power(CLUB_ROLE.QUEEN) && targetPower < actorPower;
  }

  static canAssignRole(members, targetId, role, actorId) {
    const actor = String(actorId || '').trim();
    const target = String(targetId || '').trim();
    if (!Object.hasOwn(POWER, role) || !actor || !target || actor === target) return false;
    const targetMember = this.member(members, target);
    if (!targetMember) return false;
    const actorRole = this.roleOf(members, actor);
    const actorPower = this.power(actorRole);
    const targetPower = this.power(targetMember.role);
    if (actorPower < this.power(CLUB_ROLE.QUEEN) || targetPower > actorPower) return false;
    if (role === CLUB_ROLE.FOUNDER && actorRole !== CLUB_ROLE.FOUNDER) return false;
    if (role !== targetMember.role && STAFF_CAPS[role]) {
      const count = members.filter(member => member.role === role && member.id !== target).length;
      if (count >= STAFF_CAPS[role]) return false;
    }
    return true;
  }

  static assignRole(members, targetId, role, actorId) {
    if (!this.canAssignRole(members, targetId, role, actorId)) return null;
    const next = members.map(member => ({ ...member }));
    const actor = next.find(member => member.id === actorId);
    const target = next.find(member => member.id === targetId);
    const previousTargetRole = target.role;
    target.role = role;
    // Founder transfer is a direct handover: the outgoing founder takes
    // the target's former rank, matching the Godot source behavior.
    if (role === CLUB_ROLE.FOUNDER) actor.role = previousTargetRole;
    return next;
  }

  static canRemoveMember(members, targetId, actorId) {
    return this.canManageMember(members, targetId, actorId);
  }

  static removeMember(members, targetId, actorId) {
    if (!this.canRemoveMember(members, targetId, actorId)) return null;
    return members.filter(member => member.id !== targetId).map(member => ({ ...member }));
  }

  static addMember(members, member) {
    const current = this.normalizeMembers(members);
    const id = String(member?.id || '').trim();
    if (!id || this.member(current, id) || current.length >= this.MAX_MEMBERS) return null;
    const name = String(member?.name || '').trim().slice(0, 40);
    if (!name) return null;
    return [...current, {
      id,
      name,
      icon: String(member.icon || '♟').slice(0, 8),
      nexus: Math.max(0, Math.min(3000, Math.round(Number(member.nexus) || 0))),
      role: CLUB_ROLE.PAWN
    }];
  }
}
