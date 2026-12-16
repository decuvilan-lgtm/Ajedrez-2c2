/**
 * ClubChatService
 * Local-only port of club_chat_service.gd. It models chat, friendly challenges,
 * team-slot selection and watchable match records; it is not a network transport.
 */
const MAX_CHAT_ITEMS = 80;
const WHITE = 0;
const BLACK = 1;
const clean = (value, max = 120) => String(value ?? '').trim().slice(0, max);
const clone = value => structuredClone(value);

export class ClubChatService extends EventTarget {
  constructor({ identity = {} } = {}) {
    super();
    this.identity = {
      id: clean(identity.id || 'local_player', 80),
      name: clean(identity.name || 'Jugador', 40),
      icon: clean(identity.icon || '♟', 8)
    };
    this.messagesByClub = {};
    this.challengesByClub = {};
    this.matchesByClub = {};
  }

  _list(bucket, clubId) {
    const id = clean(clubId, 80);
    if (!id) return null;
    if (!Array.isArray(bucket[id])) bucket[id] = [];
    return bucket[id];
  }

  _trimMessages(clubId) {
    const list = this._list(this.messagesByClub, clubId);
    if (list && list.length > MAX_CHAT_ITEMS) this.messagesByClub[clubId] = list.slice(-MAX_CHAT_ITEMS);
  }

  _emit() { this.dispatchEvent(new Event('change')); }
  getMessages(clubId) { return clone(this._list(this.messagesByClub, clubId) || []); }
  getActiveChallenges(clubId) {
    return clone((this._list(this.challengesByClub, clubId) || [])
      .filter(item => item.status === 'pending' || item.status === 'ready'));
  }
  getWatchableMatches(clubId) {
    return clone((this._list(this.matchesByClub, clubId) || []).filter(item => item.watchable));
  }
  getMatch(clubId, matchId) {
    const match = (this._list(this.matchesByClub, clubId) || []).find(item => item.id === matchId);
    return match ? clone(match) : null;
  }

  sendMessage(clubId, author, textValue, icon = '♟') {
    const id = clean(clubId, 80);
    const text = clean(textValue, 500);
    if (!id || !text) return false;
    this._list(this.messagesByClub, id).push({
      author: clean(author, 40), icon: clean(icon, 8), text, kind: 'message'
    });
    this._trimMessages(id);
    this._emit();
    return true;
  }

  sendEmote(clubId, author, emoteId, icon = '♟') {
    const id = clean(clubId, 80);
    const emote = clean(emoteId, 80);
    if (!id || !emote) return false;
    this._list(this.messagesByClub, id).push({
      author: clean(author, 40), icon: clean(icon, 8), text: '', kind: 'emote', emote_id: emote
    });
    this._trimMessages(id);
    this._emit();
    return true;
  }

  _findChallenge(clubId, challengeId) {
    return (this._list(this.challengesByClub, clubId) || []).find(item => item.id === clean(challengeId, 100)) || null;
  }

  createChallenge(clubId, mode) {
    const id = clean(clubId, 80);
    if (!id || !['1c1', '2c2'].includes(mode)) return null;
    const stamp = Date.now();
    const challenge = {
      id: `${mode}_${stamp}_${Math.random().toString(36).slice(2, 6)}`,
      mode,
      sender_id: this.identity.id,
      sender: this.identity.name,
      acceptor_ids: [],
      acceptor_names: {},
      slots: [this.identity.id, '', '', ''],
      slot_names: [this.identity.name, '', '', ''],
      slot_teams: [-1, -1, -1, -1],
      players_required: mode === '1c1' ? 2 : 4,
      accepted: 0,
      required: mode === '1c1' ? 1 : 3,
      status: 'pending',
      kind: 'challenge',
      competitive: false,
      affects_rating: false,
      affects_cups: false,
      affects_pair_points: false,
      affects_nexus: false
    };
    this._list(this.challengesByClub, id).push(challenge);
    this._list(this.messagesByClub, id).push({
      author: this.identity.name, icon: this.identity.icon,
      text: `Desafío amistoso ${mode.toUpperCase()} · ${this.rosterText(challenge)}`,
      kind: 'challenge', challenge_id: challenge.id
    });
    this._trimMessages(id);
    this._emit();
    return clone(challenge);
  }

  _readyFor2c2(challenge) {
    return challenge.slots.length >= 4 && challenge.slots.every(Boolean) &&
      challenge.slot_teams.filter(team => team === WHITE).length === 2 &&
      challenge.slot_teams.filter(team => team === BLACK).length === 2;
  }

  acceptChallenge(clubId, challengeId, participantId = '') {
    const challenge = this._findChallenge(clubId, challengeId);
    const voterId = clean(participantId || this.identity.id, 80);
    if (!challenge || challenge.status !== 'pending' || !voterId || voterId === challenge.sender_id ||
        challenge.acceptor_ids.includes(voterId)) return false;
    const slot = challenge.slots.findIndex((value, index) => index > 0 && !value);
    if (slot < 0) return false;
    const name = voterId === this.identity.id ? this.identity.name : voterId;
    challenge.acceptor_ids.push(voterId);
    challenge.slots[slot] = voterId;
    challenge.slot_names[slot] = name;
    challenge.acceptor_names[voterId] = name;
    challenge.accepted = challenge.acceptor_ids.length;
    if (challenge.mode === '1c1') {
      challenge.slot_teams = [WHITE, BLACK, -1, -1];
      challenge.status = 'ready';
      this.beginFriendlyMatch(clubId, challengeId);
    } else if (this._readyFor2c2(challenge)) {
      challenge.status = 'ready';
      this.beginFriendlyMatch(clubId, challengeId);
    }
    this._emit();
    return true;
  }

  _localSlot(challenge) { return challenge.slots.indexOf(this.identity.id); }

  chooseChallengeSide(clubId, challengeId, team, participantId = '') {
    if (![WHITE, BLACK].includes(team)) return false;
    const target = clean(participantId || this.identity.id, 80);
    if (target !== this.identity.id) return false;
    const challenge = this._findChallenge(clubId, challengeId);
    if (!challenge || challenge.mode !== '2c2' || challenge.status === 'accepted') return false;
    const slot = this._localSlot(challenge);
    if (slot < 0) return false;
    const occupied = challenge.slot_teams.filter(value => value === team).length;
    if (challenge.slot_teams[slot] !== team && occupied >= 2) return false;
    challenge.slot_teams[slot] = team;
    challenge.status = this._readyFor2c2(challenge) ? 'ready' : 'pending';
    if (challenge.status === 'ready') this.beginFriendlyMatch(clubId, challengeId);
    this._emit();
    return true;
  }

  availableTeamSlots(challenge) {
    const teams = Array.isArray(challenge?.slot_teams) ? challenge.slot_teams : [];
    return {
      white: 2 - teams.filter(team => team === WHITE).length,
      black: 2 - teams.filter(team => team === BLACK).length
    };
  }

  rosterText(challenge) {
    const names = challenge?.slot_names || [];
    const teams = challenge?.slot_teams || [];
    return [0, 1, 2, 3].map(index => {
      let name = clean(names[index], 40) || '🔍';
      if (challenge.mode === '2c2') {
        if (teams[index] === WHITE) name += ' · Blancas';
        else if (teams[index] === BLACK) name += ' · Negras';
      }
      return name;
    }).join('/');
  }

  cancelChallenge(clubId, challengeId) {
    const challenge = this._findChallenge(clubId, challengeId);
    if (!challenge || challenge.status === 'accepted' || this.identity.id !== challenge.sender_id) return false;
    challenge.status = 'cancelled';
    this._list(this.messagesByClub, clubId).push({
      author: 'Sistema', icon: '♟', text: 'Desafío cancelado.', kind: 'system'
    });
    this._trimMessages(clubId);
    this._emit();
    return true;
  }

  requiredAcceptances(mode) { return mode === '1c1' ? 1 : mode === '2c2' ? 3 : 0; }

  beginFriendlyMatch(clubId, challengeId) {
    const challenge = this._findChallenge(clubId, challengeId);
    if (!challenge) return null;
    if (challenge.match_id) return this.getMatch(clubId, challenge.match_id);
    if (challenge.mode === '2c2' && !this._readyFor2c2(challenge)) return null;
    const match = {
      id: `CLUB_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      challenge_id: challengeId,
      mode: challenge.mode,
      status: 'live',
      players: [...challenge.slot_names],
      player_ids: [...challenge.slots],
      slot_teams: [...challenge.slot_teams],
      watchable: true,
      competitive: false,
      affects_rating: false,
      affects_cups: false,
      affects_pair_points: false,
      affects_nexus: false,
      moves: 0,
      winner_team: -1,
      replay_data: {}
    };
    this._list(this.matchesByClub, clubId).push(match);
    challenge.match_id = match.id;
    challenge.status = 'accepted';
    this._list(this.messagesByClub, clubId).push({
      author: 'Sistema', icon: '♟',
      text: `Partida amistosa en curso · ${this.rosterText(challenge)}`,
      kind: 'club_match', match_id: match.id
    });
    this._trimMessages(clubId);
    this._emit();
    return clone(match);
  }

  finishFriendlyMatch(clubId, matchId, winnerTeam = -1, moves = 0, replayData = {}) {
    const match = (this._list(this.matchesByClub, clubId) || []).find(item => item.id === matchId);
    if (!match || ![-1, WHITE, BLACK].includes(winnerTeam)) return false;
    match.status = 'finished';
    match.winner_team = winnerTeam;
    match.moves = Math.max(0, Math.round(Number(moves) || 0));
    match.replay_data = replayData && typeof replayData === 'object' ? clone(replayData) : {};
    this._list(this.messagesByClub, clubId).push({
      author: 'Sistema', icon: '🏆',
      text: `Partida amistosa finalizada · ${match.moves} jugadas`,
      kind: 'club_match', match_id: matchId
    });
    this._trimMessages(clubId);
    this._emit();
    return true;
  }
}
