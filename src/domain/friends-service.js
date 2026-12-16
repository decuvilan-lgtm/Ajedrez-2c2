/**
 * FriendsService
 * Mirrors the source game's friend/request state transitions.
 * This adapter is intentionally local-only until authenticated social APIs exist.
 */
const STORAGE_KEY = 'ajedrez2c2.social.friends.v1';
const MAX_FRIENDS = 500;
const MAX_REQUESTS = 100;

function cleanText(value, max = 40) {
  return String(value ?? '').trim().slice(0, max);
}

function normalizePlayer(value) {
  if (!value || typeof value !== 'object') return null;
  const id = cleanText(value.id, 80);
  const name = cleanText(value.name, 40);
  if (!id || !name) return null;
  const nexus = Number(value.nexus);
  return {
    id,
    name,
    icon: cleanText(value.icon || '♟', 8) || '♟',
    nexus: Number.isFinite(nexus) ? Math.max(0, Math.min(3000, Math.round(nexus))) : 0,
    source: cleanText(value.source || 'local', 32)
  };
}

export class FriendsService extends EventTarget {
  constructor(storage = globalThis.localStorage) {
    super();
    this.storage = storage;
    this.friends = [];
    this.pendingRequests = [];
    this._load();
  }

  _load() {
    try {
      const raw = JSON.parse(this.storage?.getItem(STORAGE_KEY) || '{}');
      const friendIds = new Set();
      this.friends = (Array.isArray(raw.friends) ? raw.friends : [])
        .map(normalizePlayer).filter(item => {
          if (!item || friendIds.has(item.id)) return false;
          friendIds.add(item.id);
          return true;
        }).slice(0, MAX_FRIENDS);
      const requestIds = new Set(friendIds);
      this.pendingRequests = (Array.isArray(raw.pendingRequests) ? raw.pendingRequests : [])
        .map(normalizePlayer).filter(item => {
          if (!item || requestIds.has(item.id)) return false;
          requestIds.add(item.id);
          return true;
        }).slice(0, MAX_REQUESTS);
    } catch {
      this.friends = [];
      this.pendingRequests = [];
    }
  }

  _persist() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify({
        friends: this.friends,
        pendingRequests: this.pendingRequests
      }));
      return Boolean(this.storage);
    } catch {
      return false;
    }
  }

  _commit(previous) {
    if (!this._persist()) {
      this.friends = previous.friends;
      this.pendingRequests = previous.pendingRequests;
      return false;
    }
    this.dispatchEvent(new Event('change'));
    return true;
  }

  _snapshot() {
    return {
      friends: this.friends.map(item => ({ ...item })),
      pendingRequests: this.pendingRequests.map(item => ({ ...item }))
    };
  }

  getFriends() {
    return this.friends.map(item => ({ ...item }));
  }

  getPendingRequests() {
    return this.pendingRequests.map(item => ({ ...item }));
  }

  isFriend(playerId) {
    const id = cleanText(playerId, 80);
    return this.friends.some(friend => friend.id === id);
  }

  sendRequest(player, source = 'match_result') {
    const item = normalizePlayer({ ...player, source });
    if (!item || this.isFriend(item.id) ||
        this.pendingRequests.some(request => request.id === item.id) ||
        this.pendingRequests.length >= MAX_REQUESTS) return false;
    const previous = this._snapshot();
    this.pendingRequests.push(item);
    return this._commit(previous);
  }

  requestFromMatch(player) {
    return this.sendRequest(player, 'match_result');
  }

  acceptRequest(playerId) {
    const id = cleanText(playerId, 80);
    const index = this.pendingRequests.findIndex(item => item.id === id);
    if (index < 0 || this.friends.length >= MAX_FRIENDS) return false;
    const previous = this._snapshot();
    const [accepted] = this.pendingRequests.splice(index, 1);
    this.friends.push({ ...accepted, source: 'accepted_request' });
    return this._commit(previous);
  }

  rejectRequest(playerId) {
    const id = cleanText(playerId, 80);
    const index = this.pendingRequests.findIndex(item => item.id === id);
    if (index < 0) return false;
    const previous = this._snapshot();
    this.pendingRequests.splice(index, 1);
    return this._commit(previous);
  }

  removeFriend(playerId) {
    const id = cleanText(playerId, 80);
    const index = this.friends.findIndex(item => item.id === id);
    if (index < 0) return false;
    const previous = this._snapshot();
    this.friends.splice(index, 1);
    return this._commit(previous);
  }
}
