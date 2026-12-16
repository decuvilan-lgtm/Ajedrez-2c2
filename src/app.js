import { MatchController } from './domain/match-controller.js';
import { MatchView } from './ui/match-view.js';
import { LocalStore } from './domain/local-store.js';
import { ReplaySession } from './domain/replay-session.js';

const $ = id => document.getElementById(id);
const store = new LocalStore();

let controller = null;
let view = null;
let replay = null;
let timer = null;
let savedFor = null;

function refreshHome() {
  const profile = store.profile();
  $('profile-name').value = profile.name;
  $('profile-avatar').value = profile.avatar;
  const games = store.games();
  $('history-count').textContent = games.length + ' partidas';
  const list = $('history-list');
  list.replaceChildren();

  if (!games.length) {
    list.textContent = 'Todavía no hay partidas guardadas.';
    return;
  }

  games.slice(0, 8).forEach(game => {
    const button = document.createElement('button');
    button.className = 'history-item';
    const date = new Date(game.date);
    const title = document.createElement('strong');
    const details = document.createElement('small');
    const action = document.createElement('span');
    title.textContent = game.mode.toUpperCase() + ' · ' + game.moves.length + ' movimientos';
    details.textContent = date.toLocaleDateString() + ' · ' +
      date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    action.textContent = 'Ver partida →';
    button.append(title, details, action);
    button.addEventListener('click', () => openReplay(game.id));
    list.append(button);
  });
}

function saveCurrent() {
  if (!controller || controller.readOnly || !controller.log.length || savedFor === controller) return;
  const saved = store.saveGame({
    mode: controller.mode,
    moves: controller.log.map(move => ({
      san: move.san,
      from: move.from,
      to: move.to,
      seat: move.seat
    })),
    result: controller.result || null
  });
  if (saved) savedFor = controller;
}

function stopTimer() {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

function startLiveGame(mode) {
  if (typeof Chess !== 'function') {
    alert('No se pudo cargar el motor de reglas. Comprueba la conexión.');
    return;
  }

  saveCurrent();
  stopTimer();
  replay = null;
  controller = new MatchController(Chess, mode, 10);
  controller.localPlayerName = store.profile().name;
  savedFor = null;
  view = new MatchView(controller);

  $('analysis-card').hidden = true;
  $('replay-controls').hidden = true;
  ['undo', 'suggest', 'question', 'swap', 'draw', 'resign', 'save-replay'].forEach(id => { $(id).disabled = false; });
  $('analyze').hidden = false;
  $('analyze').textContent = 'Analizar';
  $('reset').textContent = '＋ Nueva partida';
  $('home').classList.add('hidden');
  $('game').classList.remove('hidden');
  timer = setInterval(() => controller?.tick(), 250);
}

function returnHome() {
  saveCurrent();
  stopTimer();
  replay = null;
  $('game').classList.add('hidden');
  $('home').classList.remove('hidden');
  refreshHome();
}

function renderReplayPosition(index) {
  if (!replay || !controller || !view) return;
  const state = replay.seek(index);
  controller.game = state.game;
  controller.log = replay.moves.slice(0, state.cursor);
  controller.seatMoves = { white: 0, black: 0 };
  controller.log.forEach(move => {
    controller.seatMoves[move.color === 'w' ? 'white' : 'black'] += 1;
  });
  controller.running = false;
  view.render();

  $('mode-label').textContent = 'REPETICIÓN · SOLO LECTURA';
  $('status').textContent = state.cursor === 0
    ? 'Posición inicial.'
    : 'Movimiento ' + state.cursor + ' de ' + state.length + '.';
  $('replay-position').value = String(state.cursor);
  $('replay-counter').textContent = state.cursor + ' / ' + state.length;
  $('replay-prev').disabled = state.cursor === 0;
  $('replay-next').disabled = state.cursor === state.length;
  $('undo').disabled = true;
  $('suggest').disabled = true;
  $('question').disabled = true;
  $('swap').disabled = true;
  $('draw').disabled = true;
  $('resign').disabled = true;
  $('save-replay').disabled = true;
}

function openReplay(id) {
  const record = store.getGame(id);
  if (!record || typeof Chess !== 'function') return;

  saveCurrent();
  stopTimer();
  replay = new ReplaySession(Chess, record);
  controller = new MatchController(Chess, record.mode, 10);
  controller.localPlayerName = store.profile().name;
  controller.readOnly = true;
  controller.result = record.result || null;
  view = new MatchView(controller);

  $('home').classList.add('hidden');
  $('game').classList.remove('hidden');
  $('analysis-card').hidden = true;
  $('replay-controls').hidden = false;
  $('replay-position').max = String(replay.length);
  $('analyze').hidden = false;
  $('analyze').textContent = 'Analizar partida';
  $('reset').textContent = 'Volver al inicio';
  renderReplayPosition(0);
}

function toggleAnalysis() {
  if (!controller) return;
  const card = $('analysis-card');
  card.hidden = !card.hidden;

  if (!card.hidden) {
    const history = controller.game.history({ verbose: true });
    const captures = history.filter(move => move.captured).length;
    const checks = history.filter(move => move.san.includes('+') || move.san.includes('#')).length;
    const highlights = history.map((move, index) => {
      const notes = [];
      if (move.captured) notes.push('captura');
      if (move.san.includes('+')) notes.push('jaque');
      if (move.san.includes('#')) notes.push('mate');
      return notes.length ? (index + 1) + '. ' + move.san + ': ' + notes.join(', ') : null;
    }).filter(Boolean).slice(-6);

    $('analysis-text').textContent =
      'Revisión básica, sin motor de análisis: ' + history.length +
      ' medias jugadas, ' + captures + ' capturas y ' + checks +
      ' jaques/mates. ' +
      (highlights.length ? 'Momentos destacados: ' + highlights.join(' · ') :
        'Todavía no hay momentos tácticos destacados.');
    $('analyze').textContent = 'Cerrar análisis';
  } else {
    $('analyze').textContent = replay ? 'Analizar partida' : 'Analizar';
  }
}

function bindEvents() {
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => startLiveGame(button.dataset.mode === '2c2' ? '2c2' : '1c1'));
  });

  $('home-link').addEventListener('click', event => {
    event.preventDefault();
    returnHome();
  });
  $('back').addEventListener('click', returnHome);
  $('flip').addEventListener('click', () => {
    if (!view) return;
    view.board.flipped = !view.board.flipped;
    view.board.render();
  });
  $('undo').addEventListener('click', () => {
    if (controller && !controller.readOnly) controller.undo();
  });
  $('reset').addEventListener('click', () => {
    if (replay) returnHome();
    else startLiveGame(controller?.mode || '2c2');
  });
  $('suggest').addEventListener('click', () => {
    if (controller?.readOnly) return;
    const value = prompt('¿Qué jugada sugieres?');
    if (value) controller?.suggest(value);
  });
  $('question').addEventListener('click', () => {
    if (controller?.readOnly) return;
    const value = prompt('¿Qué quieres cuestionar?');
    if (value) controller?.question(value);
  });
  $('swap').addEventListener('click', () => {
    if (!controller?.readOnly) controller?.swapSeats();
  });
  $('draw').addEventListener('click', () => {
    if (!controller?.readOnly) controller?.offerDraw();
  });
  $('resign').addEventListener('click', () => {
    if (controller && !controller.readOnly && confirm('¿Rendirse?')) controller.resign();
  });
  $('chat-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!controller?.readOnly) controller?.sendChat($('chat-input').value);
    $('chat-input').value = '';
  });
  $('save-replay').addEventListener('click', () => {
    if (!controller || controller.readOnly) return;
    saveCurrent();
    refreshHome();
    alert('Partida guardada en este dispositivo.');
  });
  $('analyze').addEventListener('click', toggleAnalysis);
  $('save-profile').addEventListener('click', () => {
    store.updateProfile($('profile-name').value, $('profile-avatar').value);
    refreshHome();
  });

  $('replay-prev').addEventListener('click', () => renderReplayPosition(replay.cursor - 1));
  $('replay-next').addEventListener('click', () => renderReplayPosition(replay.cursor + 1));
  $('replay-first').addEventListener('click', () => renderReplayPosition(0));
  $('replay-last').addEventListener('click', () => renderReplayPosition(replay.length));
  $('replay-position').addEventListener('input', event => renderReplayPosition(event.target.value));
}

bindEvents();
refreshHome();
