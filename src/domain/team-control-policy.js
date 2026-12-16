/**
 * TeamControlPolicy
 * Pure local policy for 2C2 seat delegation.
 * A real online match must source player identity and connection status
 * from an authenticated, authoritative server.
 */
export const CONNECTION = Object.freeze({
  CONNECTED: 'connected',
  GRACE: 'grace_period',
  DISCONNECTED: 'disconnected'
});

export class TeamControlPolicy {
  constructor() {
    this.teams = new Map();
    this.playerTeam = new Map();
    this.playerStatus = new Map();
    this.terminalMatches = new Set();
  }

  registerTeam(teamId, playerA, playerB) {
    const id = String(teamId || '').trim();
    const a = String(playerA || '').trim();
    const b = String(playerB || '').trim();
    if (!id || !a || !b || a === b || this.teams.has(id) ||
        this.playerTeam.has(a) || this.playerTeam.has(b)) return false;

    this.teams.set(id, { players: [a, b], active: true });
    this.playerTeam.set(a, id);
    this.playerTeam.set(b, id);
    this.playerStatus.set(a, CONNECTION.CONNECTED);
    this.playerStatus.set(b, CONNECTION.CONNECTED);
    return true;
  }

  setPlayerStatus(playerId, status) {
    const id = String(playerId || '').trim();
    if (!this.playerTeam.has(id) || !Object.values(CONNECTION).includes(status)) return false;
    const previous = this.playerStatus.get(id) || CONNECTION.DISCONNECTED;
    // A delayed grace event must not undo a confirmed disconnect.
    if (previous === CONNECTION.DISCONNECTED && status === CONNECTION.GRACE) return false;
    this.playerStatus.set(id, status);
    return true;
  }

  setMatchTerminal(matchId) {
    const id = String(matchId || '').trim();
    if (!id || this.terminalMatches.has(id)) return false;
    this.terminalMatches.add(id);
    return true;
  }

  isMatchTerminal(matchId) {
    return this.terminalMatches.has(String(matchId || '').trim());
  }

  partnerOf(playerId) {
    const id = String(playerId || '').trim();
    const teamId = this.playerTeam.get(id);
    const team = teamId ? this.teams.get(teamId) : null;
    return team?.players.find(member => member !== id) || '';
  }

  canControlSeat(actorId, seatOwnerId, matchId = '') {
    const actor = String(actorId || '').trim();
    const owner = String(seatOwnerId || '').trim();
    if (!actor || !owner || !this.playerTeam.has(actor) || !this.playerTeam.has(owner)) return false;
    if (matchId && this.isMatchTerminal(matchId)) return false;
    if (this.playerTeam.get(actor) !== this.playerTeam.get(owner)) return false;
    if (this.playerStatus.get(actor) !== CONNECTION.CONNECTED) return false;
    if (actor === owner) return true;
    return this.playerStatus.get(owner) === CONNECTION.DISCONNECTED;
  }

  canRequestDraw(actorId, matchId = '') {
    return this._isConnectedTeamMember(actorId) && (!matchId || !this.isMatchTerminal(matchId));
  }

  partnerApprovalRequiredForDraw(actorId) {
    if (!this._isConnectedTeamMember(actorId)) return true;
    return this.playerStatus.get(this.partnerOf(actorId)) !== CONNECTION.DISCONNECTED;
  }

  canResignTeam(actorId, matchId = '') {
    return this._isConnectedTeamMember(actorId) && (!matchId || !this.isMatchTerminal(matchId));
  }

  _isConnectedTeamMember(playerId) {
    const id = String(playerId || '').trim();
    return this.playerTeam.has(id) && this.playerStatus.get(id) === CONNECTION.CONNECTED;
  }
}
