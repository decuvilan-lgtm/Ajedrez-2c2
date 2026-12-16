import { ClubAuthority, CLUB_ROLE } from './club-authority.js';

const STORAGE_KEY = 'ajedrez2c2.social.clubs.v1';
const ACCESS = Object.freeze({ PUBLIC: 'public', NEXUS: 'nexus', INVITE: 'invite' });
const MAX_NEXUS = 3000;
const BATCH_SIZE = 6;
const MORE_BATCH_SIZE = 4;

const clone = value => structuredClone(value);
const clean = (value, max = 80) => String(value ?? '').trim().slice(0, max);
const clamp = (value, min, max) => Math.max(min, Math.min(max, Math.round(Number(value) || 0)));

function normalizeClub(raw) {
  const access = Object.values(ACCESS).includes(raw.access_type)
    ? raw.access_type
    : (Number(raw.min_nexus) > 0 ? ACCESS.NEXUS : ACCESS.PUBLIC);
  return {
    ...raw,
    id: clean(raw.id),
    name: clean(raw.name, 40),
    description: clean(raw.description, 240),
    icon: clean(raw.icon || '♟', 8),
    members: clamp(raw.members, 1, ClubAuthority.MAX_MEMBERS),
    founder: clean(raw.founder || 'Fundador', 40),
    access_type: access,
    public: access === ACCESS.PUBLIC,
    min_nexus: clamp(raw.min_nexus, 0, MAX_NEXUS),
    nexus_only: access === ACCESS.NEXUS
  };
}

function seedCatalog() {
  const first = [
    { id: 'c1', name: 'Los Caballos', description: 'Club amistoso para partidas y análisis.', icon: '♞', members: 28, founder: 'Mica', access_type: ACCESS.PUBLIC, min_nexus: 0 },
    { id: 'c2', name: 'Torre Norte', description: 'Jugadores activos que buscan mejorar.', icon: '♜', members: 35, founder: 'Alex', access_type: ACCESS.PUBLIC, min_nexus: 0 },
    { id: 'c3', name: 'Mate en Tres', description: 'Retos, tácticas y partidas rápidas.', icon: '♟', members: 18, founder: 'Luna', access_type: ACCESS.PUBLIC, min_nexus: 0 },
    { id: 'c4', name: 'NEXUS 500+', description: 'Comunidad para jugadores con exigencia competitiva.', icon: '♛', members: 47, founder: 'Noah', access_type: ACCESS.NEXUS, min_nexus: 500 },
    { id: 'c5', name: 'Guardia Real', description: 'Club privado de amistades y práctica.', icon: '♚', members: 28, founder: 'Sofia', access_type: ACCESS.INVITE, min_nexus: 0 },
    { id: 'c6', name: 'NEXUS 2500', description: 'Club privado para jugadores de NEXUS alto.', icon: '♜', members: 31, founder: 'Eragon', access_type: ACCESS.NEXUS, min_nexus: 2500 }
  ];
  for (let i = 7; i <= 40; i += 1) {
    const access = i % 4 === 0 ? ACCESS.NEXUS : (i % 5 === 0 ? ACCESS.INVITE : ACCESS.PUBLIC);
    first.push({
      id: `c${i}`, name: `Club ${String(i).padStart(2, '0')}`,
      description: `Comunidad de ajedrez ${String(i).padStart(2, '0')}. Explora, conoce jugadores y juega.`,
      icon: ['♟', '♞', '♜', '♝', '♛', '♚'][i % 6],
      members: 10 + (i * 7) % 40, founder: `Fundador ${String(i).padStart(2, '0')}`,
      access_type: access, min_nexus: access === ACCESS.NEXUS ? 400 + (i % 6) * 200 : 0
    });
  }
  return first.map(normalizeClub);
}

function seedMembers(club) {
  const id = club.id;
  const members = [
    { id: `seed_${id}_founder`, name: club.founder, icon: '♚', nexus: 800, role: CLUB_ROLE.FOUNDER },
    { id: `${id}_mica`, name: 'Mica', icon: '♟', nexus: 1200, role: CLUB_ROLE.QUEEN },
    { id: `${id}_alex`, name: 'Alex', icon: '♞', nexus: 980, role: CLUB_ROLE.ROOK },
    { id: `${id}_luna`, name: 'Luna', icon: '♝', nexus: 720, role: CLUB_ROLE.BISHOP },
    { id: `${id}_noah`, name: 'Noah', icon: '♜', nexus: 640, role: CLUB_ROLE.KNIGHT }
  ];
  for (let index = 5; index < club.members; index += 1) {
    members.push({ id: `${id}_member_${index}`, name: `Jugador ${String(index).padStart(2, '0')}`, icon: '♟', nexus: 500 + ((index * 37) % 1100), role: CLUB_ROLE.PAWN });
  }
  return members;
}

export class ClubService extends EventTarget {
  static ACCESS = ACCESS;
  static MAX_MEMBERS = ClubAuthority.MAX_MEMBERS;

  constructor({ identity = {}, storage = globalThis.localStorage } = {}) {
    super();
    this.identity = {
      id: clean(identity.id || 'local_player'),
      name: clean(identity.name || 'Jugador', 40),
      nexus: clamp(identity.nexus ?? 1000, 0, MAX_NEXUS)
    };
    this.storage = storage;
    this.catalog = seedCatalog();
    this.membersByClub = Object.fromEntries(this.catalog.map(club => [club.id, seedMembers(club)]));
    this.requestsByClub = {};
    this.invitesByClub = {};
    this.joinedIds = {};
    this.detailSeenIds = {};
    this.visibleCount = Math.min(BATCH_SIZE, this.catalog.length);
    this.activeClubId = '';
    this.selectedClubId = '';
    this._load();
  }

  _snapshot() {
    return {
      catalog: clone(this.catalog), membersByClub: clone(this.membersByClub),
      requestsByClub: clone(this.requestsByClub), invitesByClub: clone(this.invitesByClub),
      joinedIds: clone(this.joinedIds), detailSeenIds: clone(this.detailSeenIds),
      visibleCount: this.visibleCount, activeClubId: this.activeClubId,
      selectedClubId: this.selectedClubId
    };
  }

  _load() {
    try {
      const saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) || 'null');
      if (!saved || saved.version !== 1) return;
      if (Array.isArray(saved.catalog)) this.catalog = saved.catalog.map(normalizeClub);
      for (const key of ['membersByClub', 'requestsByClub', 'invitesByClub', 'joinedIds', 'detailSeenIds']) {
        if (saved[key] && typeof saved[key] === 'object') this[key] = saved[key];
      }
      this.visibleCount = clamp(saved.visibleCount, 0, this.catalog.length) || Math.min(BATCH_SIZE, this.catalog.length);
      this.activeClubId = clean(saved.activeClubId);
      this.selectedClubId = clean(saved.selectedClubId);
    } catch { /* Corrupt local data falls back to the bundled local catalog. */ }
  }

  _commit(previous) {
    try {
      if (!this.storage) throw new Error('storage_unavailable');
      this.storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...this._snapshot() }));
    } catch {
      Object.assign(this, previous);
      return false;
    }
    this.dispatchEvent(new Event('change'));
    return true;
  }

  _members(clubId) {
    if (!Array.isArray(this.membersByClub[clubId])) this.membersByClub[clubId] = [];
    return this.membersByClub[clubId];
  }

  _clubIndex(clubId) { return this.catalog.findIndex(club => club.id === clubId); }
  getClub(clubId) { const club = this.catalog.find(item => item.id === clean(clubId)); return club ? clone(club) : null; }
  allAvailable() { return clone(this.catalog); }

  visibleClubs(search = '') {
    const needle = clean(search, 100).toLocaleLowerCase();
    const source = needle ? this.catalog : this.catalog.slice(0, this.visibleCount);
    return source.filter(club => !needle || club.name.toLocaleLowerCase().includes(needle) ||
      club.description.toLocaleLowerCase().includes(needle)).map(clone);
  }

  canLoadMore() { return this.visibleCount < this.catalog.length; }
  loadMore() {
    if (!this.canLoadMore()) return false;
    const previous = this._snapshot();
    this.visibleCount = Math.min(this.visibleCount + MORE_BATCH_SIZE, this.catalog.length);
    return this._commit(previous);
  }

  markDetailSeen(clubId) {
    if (!this.getClub(clubId)) return false;
    const previous = this._snapshot();
    this.detailSeenIds[clubId] = true;
    this.selectedClubId = clubId;
    return this._commit(previous);
  }
  hasSeenDetail(clubId) { return Boolean(this.detailSeenIds[clubId]); }
  getMembers(clubId) { return clone(this._members(clubId)); }
  localId() { return this.identity.id; }
  localNexus() { return this.identity.nexus; }

  isJoined(clubId) {
    return Boolean(this.joinedIds[`${this.identity.id}::${clubId}`] ||
      this._members(clubId).some(member => member.id === this.identity.id));
  }

  _clubFull(clubId) { return this._members(clubId).length >= ClubAuthority.MAX_MEMBERS; }

  _addMember(clubId, member) {
    const clubIndex = this._clubIndex(clubId);
    if (clubIndex < 0 || this._clubFull(clubId)) return false;
    const members = ClubAuthority.addMember(this._members(clubId), member);
    if (!members) return false;
    this.membersByClub[clubId] = members;
    this.catalog[clubIndex].members = members.length;
    this.joinedIds[`${clean(member.id)}::${clubId}`] = true;
    return true;
  }

  joinClub(clubId) {
    const club = this.getClub(clubId);
    if (!club) return false;
    if (this.isJoined(clubId)) { this.activeClubId = clubId; return true; }
    if (club.access_type !== ACCESS.PUBLIC) return false;
    const previous = this._snapshot();
    if (!this._addMember(clubId, { ...this.identity, icon: '♟' })) return false;
    this.activeClubId = clubId;
    return this._commit(previous);
  }

  requestJoin(clubId) {
    const club = this.getClub(clubId);
    if (!club) return { ok: false, reason: 'club_not_found' };
    if (this.isJoined(clubId)) { this.activeClubId = clubId; return { ok: true, status: 'joined' }; }
    if (this._clubFull(clubId)) return { ok: false, reason: 'club_full' };
    if (club.access_type === ACCESS.PUBLIC) {
      const ok = this.joinClub(clubId);
      return { ok, status: ok ? 'joined' : 'failed' };
    }
    if (club.access_type === ACCESS.NEXUS && this.localNexus() < club.min_nexus) {
      return { ok: false, reason: 'nexus_low', required: club.min_nexus, current: this.localNexus() };
    }
    if (club.access_type === ACCESS.INVITE) {
      if (!this.hasInvitation(clubId, this.identity.id)) return { ok: false, reason: 'invite_required' };
      const ok = this.acceptInvitation(clubId);
      return { ok, status: ok ? 'joined' : 'failed' };
    }
    const requests = this.requestsByClub[clubId] || [];
    if (requests.some(item => item.id === this.identity.id)) return { ok: true, status: 'pending' };
    const previous = this._snapshot();
    this.requestsByClub[clubId] = [...requests, { ...this.identity, requested_at: Date.now() }];
    if (!this._commit(previous)) return { ok: false, reason: 'storage_failed' };
    return { ok: true, status: 'pending' };
  }

  getJoinRequests(clubId) { return clone(this.requestsByClub[clubId] || []); }
  canApproveRequests(clubId, actorId = this.identity.id) {
    return ClubAuthority.canApproveRequests(this._members(clubId), actorId);
  }
  canInvite(clubId, actorId = this.identity.id) {
    return ClubAuthority.canInvite(this._members(clubId), actorId);
  }
  canManageRoles(clubId, actorId = this.identity.id) {
    return ClubAuthority.canManageRoles(this._members(clubId), actorId);
  }

  approveJoinRequest(clubId, memberId, actorId = this.identity.id) {
    if (!this.canApproveRequests(clubId, actorId) || this._clubFull(clubId)) return false;
    const requests = this.requestsByClub[clubId] || [];
    const request = requests.find(item => item.id === memberId);
    if (!request) return false;
    const previous = this._snapshot();
    if (!this._addMember(clubId, request)) return false;
    this.requestsByClub[clubId] = requests.filter(item => item.id !== memberId);
    return this._commit(previous);
  }

  rejectJoinRequest(clubId, memberId, actorId = this.identity.id) {
    if (!this.canApproveRequests(clubId, actorId)) return false;
    const requests = this.requestsByClub[clubId] || [];
    if (!requests.some(item => item.id === memberId)) return false;
    const previous = this._snapshot();
    this.requestsByClub[clubId] = requests.filter(item => item.id !== memberId);
    return this._commit(previous);
  }

  invitePlayer(clubId, player, actorId = this.identity.id) {
    if (!this.canInvite(clubId, actorId) || this._clubFull(clubId)) return false;
    const id = clean(player?.id);
    const name = clean(player?.name, 40);
    if (!id || !name || this._members(clubId).some(member => member.id === id)) return false;
    const invites = this.invitesByClub[clubId] || [];
    if (invites.some(invite => invite.id === id)) return false;
    const previous = this._snapshot();
    this.invitesByClub[clubId] = [...invites, {
      id, name, nexus: clamp(player.nexus, 0, MAX_NEXUS), invited_by: actorId
    }];
    return this._commit(previous);
  }

  hasInvitation(clubId, playerId) {
    return (this.invitesByClub[clubId] || []).some(invite => invite.id === clean(playerId));
  }

  acceptInvitation(clubId) {
    const id = this.identity.id;
    if (!this.hasInvitation(clubId, id) || this._clubFull(clubId)) return false;
    const previous = this._snapshot();
    if (!this._addMember(clubId, { ...this.identity, icon: '♟' })) return false;
    this.invitesByClub[clubId] = (this.invitesByClub[clubId] || []).filter(invite => invite.id !== id);
    this.activeClubId = clubId;
    return this._commit(previous);
  }

  assignRole(clubId, targetId, role, actorId = this.identity.id) {
    const previous = this._snapshot();
    const next = ClubAuthority.assignRole(this._members(clubId), targetId, role, actorId);
    if (!next) return false;
    this.membersByClub[clubId] = next;
    return this._commit(previous);
  }

  removeMember(clubId, targetId, actorId = this.identity.id) {
    const previous = this._snapshot();
    const next = ClubAuthority.removeMember(this._members(clubId), targetId, actorId);
    if (!next) return false;
    this.membersByClub[clubId] = next;
    const index = this._clubIndex(clubId);
    if (index >= 0) this.catalog[index].members = next.length;
    delete this.joinedIds[`${targetId}::${clubId}`];
    return this._commit(previous);
  }

  createClub({ name, icon, description = '', accessType = ACCESS.PUBLIC, minNexus = 0, galleryPath = '' } = {}) {
    const clubName = clean(name, 40);
    const clubIcon = clean(icon, 8);
    if (!clubName || !clubIcon) return null;
    const access = accessType === 'private' ? ACCESS.NEXUS : accessType;
    if (!Object.values(ACCESS).includes(access)) return null;
    const previous = this._snapshot();
    const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const club = normalizeClub({
      id, name: clubName, icon: clubIcon, description: clean(description, 240),
      members: 1, founder: this.identity.name, access_type: access,
      min_nexus: clamp(minNexus, 0, MAX_NEXUS), gallery_path: clean(galleryPath, 240), owner: true
    });
    this.catalog.unshift(club);
    this.membersByClub[id] = [{
      ...this.identity, icon: '♚', role: CLUB_ROLE.FOUNDER
    }];
    this.joinedIds[`${this.identity.id}::${id}`] = true;
    this.visibleCount = Math.min(Math.max(this.visibleCount, BATCH_SIZE), this.catalog.length);
    this.activeClubId = id;
    return this._commit(previous) ? clone(club) : null;
  }

  getSelectedClub() { return this.getClub(this.selectedClubId); }
  getActiveClub() { return this.getClub(this.activeClubId); }
}
