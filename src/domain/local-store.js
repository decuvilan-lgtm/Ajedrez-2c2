const STORAGE_KEY = 'ajedrez2c2.web.v1';
const MAX_SAVED_GAMES = 50;
const DEFAULT_PROFILE = Object.freeze({ name: 'Jugador', avatar: '♞' });

function createDefaults() {
  return { profile: { ...DEFAULT_PROFILE }, games: [] };
}

function normalizeProfile(value) {
  const profile = value && typeof value === 'object' ? value : {};
  const name = String(profile.name ?? DEFAULT_PROFILE.name).trim().slice(0, 22);
  const avatar = String(profile.avatar ?? DEFAULT_PROFILE.avatar).slice(0, 8);
  return {
    name: name || DEFAULT_PROFILE.name,
    avatar: avatar || DEFAULT_PROFILE.avatar
  };
}

function normalizeGame(value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.moves)) return null;
  const moves = value.moves
    .filter(move => move && typeof move === 'object' && typeof move.san === 'string')
    .map(move => ({
      san: move.san.slice(0, 24),
      from: typeof move.from === 'string' ? move.from : '',
      to: typeof move.to === 'string' ? move.to : '',
      seat: typeof move.seat === 'string' ? move.seat : null
    }));
  if (!moves.length) return null;

  return {
    id: String(value.id || ''),
    date: Number.isNaN(Date.parse(value.date)) ? new Date().toISOString() : value.date,
    mode: value.mode === '1c1' ? '1c1' : '2c2',
    result: value.result && typeof value.result === 'object' ? value.result : null,
    moves,
    players: value.players && typeof value.players === 'object'
      ? value.players
      : { white: 'Equipo claro', black: 'Equipo oscuro' }
  };
}

export class LocalStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.data = this.read();
  }

  read() {
    const defaults = createDefaults();
    try {
      const parsed = JSON.parse(this.storage?.getItem(STORAGE_KEY) || '{}');
      if (!parsed || typeof parsed !== 'object') return defaults;
      const games = Array.isArray(parsed.games)
        ? parsed.games.map(normalizeGame).filter(Boolean).slice(0, MAX_SAVED_GAMES)
        : [];
      return { profile: normalizeProfile(parsed.profile), games };
    } catch {
      return defaults;
    }
  }

  write() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
      return Boolean(this.storage);
    } catch {
      return false;
    }
  }

  profile() {
    return { ...this.data.profile };
  }

  updateProfile(name, avatar) {
    this.data.profile = normalizeProfile({ name, avatar });
    return this.write();
  }

  saveGame(game) {
    if (!game || !Array.isArray(game.moves) || !game.moves.length) return null;
    const id = globalThis.crypto?.randomUUID?.() ||
      'game-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const item = normalizeGame({
      id,
      date: new Date().toISOString(),
      mode: game.mode,
      result: game.result,
      moves: game.moves,
      players: game.players
    });
    if (!item) return null;
    this.data.games.unshift(item);
    this.data.games = this.data.games.slice(0, MAX_SAVED_GAMES);
    if (!this.write()) {
      this.data.games = this.data.games.filter(saved => saved.id !== id);
      return null;
    }
    return { ...item, moves: item.moves.map(move => ({ ...move })) };
  }

  games() {
    return this.data.games.map(game => ({
      ...game,
      moves: game.moves.map(move => ({ ...move }))
    }));
  }

  getGame(id) {
    const game = this.data.games.find(item => item.id === id);
    return game ? { ...game, moves: game.moves.map(move => ({ ...move })) } : null;
  }
}
