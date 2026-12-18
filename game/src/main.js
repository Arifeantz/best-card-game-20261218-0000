// main.js — Stormglass Duels game flow: title, turns, rival, clash, result.
// Click a card then a lane (or 1–8 then Q/W/E). Enter ends the turn:
// Captain Vey plays, every lane clashes, weather rotates, lanterns refill.
import { cardById } from './cards.js';
import {
  canPlay, checkGameOver, drawCard, laneTotal, makeInstance, newGame,
  playCard, resolveLane, startRound,
} from './engine.js';
import { planRivalTurn } from './ai.js';
import { renderHud, renderLanes, renderResult, renderRows, renderTitle, spawnConfetti, spawnFloater } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { makeRng, seedFromQuery, shotFromQuery } from './rng.js';

const els = {
  title: document.getElementById('title-screen'),
  table: document.getElementById('table-screen'),
  overlay: document.getElementById('overlay'),
  hud: document.getElementById('hud'),
  lanes: document.getElementById('lanes'),
  rivalRow: document.getElementById('rival-row'),
  playerRow: document.getElementById('player-row'),
  floaters: document.getElementById('floaters'),
};

let rng = makeRng(seedFromQuery());
let difficulty = 'storm';
let state = newGame(rng, difficulty);
const ui = { selected: null, busy: false, hint: '', clashingLane: null, redrawUsed: false, muted: false };

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  document.getElementById('stage').style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

function log(text, kind = '') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.shift();
}

function draw() {
  const onTitle = state.phase === 'title';
  els.title.classList.toggle('hidden', !onTitle);
  els.table.classList.toggle('hidden', onTitle);
  if (onTitle) {
    renderTitle(els.title, difficulty);
    wireTitle();
    return;
  }
  renderHud(els.hud, state, ui);
  renderLanes(els.lanes, state, ui);
  renderRows(els.rivalRow, els.playerRow, state, ui);
  wireTable();
  const over = state.phase === 'over';
  els.overlay.classList.toggle('hidden', !over);
  if (over) {
    renderResult(els.overlay, state);
    document.getElementById('rematch')?.addEventListener('click', restart);
  }
}

function wireTitle() {
  els.title.querySelectorAll('[data-difficulty]').forEach((button) => {
    button.addEventListener('click', () => { difficulty = button.dataset.difficulty; sfx.select(); draw(); });
  });
  document.getElementById('play')?.addEventListener('click', startMatch);
}

function wireTable() {
  els.playerRow.querySelectorAll('#player-hand .card').forEach((cardEl, index) => {
    cardEl.addEventListener('click', () => selectCard(index));
  });
  els.lanes.querySelectorAll('.lane').forEach((laneEl) => {
    laneEl.addEventListener('click', () => playSelectedToLane(Number(laneEl.dataset.lane)));
  });
  document.getElementById('end-turn')?.addEventListener('click', endTurn);
  document.getElementById('redraw')?.addEventListener('click', redrawSelected);
  document.getElementById('restart')?.addEventListener('click', restart);
  document.getElementById('mute')?.addEventListener('click', toggleMute);
}

function startMatch() {
  state = newGame(rng, difficulty);
  state.phase = 'playing';
  ui.selected = null;
  ui.busy = false;
  ui.redrawUsed = false;
  ui.hint = 'Pick a card, then a lane whose weather loves its suit.';
  log('⛈ Captain Vey shuffles under a bruised sky. Round 1 — 3 lanterns each.', 'gold');
  log('Weather forecast is printed under every lane. Plan one round ahead!', '');
  sfx.turn();
  draw();
}

function restart() {
  rng = makeRng(Math.floor(Math.random() * 1e9));
  startMatch();
}

function toggleMute() {
  ui.muted = !isMuted();
  setMuted(ui.muted);
  draw();
}

function selectCard(index) {
  if (ui.busy || state.phase !== 'playing') return;
  const card = cardById(state.player.hand[index]);
  if (!card) return;
  if (card.cost > state.player.mana) {
    ui.hint = `${card.name} needs ${card.cost} lanterns — you have ${state.player.mana}.`;
    draw();
    return;
  }
  ui.selected = ui.selected === index ? null : index;
  ui.hint = ui.selected === null ? '' : `${card.name} ready — click a glowing lane (Q/W/E).`;
  sfx.select();
  draw();
}

function describeEvents(events, whoName) {
  for (const event of events) {
    if (event.type === 'played') log(`${whoName} plays ${event.card.art} ${event.card.name} → ${event.lane}.`, event.who === 'player' ? 'good' : 'bad');
    if (event.type === 'surge') log(`✦ Surge — ${whoName} draws ${event.drawn ?? 'nothing (deck empty)'}.`, 'gold');
    if (event.type === 'mend') { log(`✚ Mend — ${whoName} restores 2 life.`, 'good'); sfx.heal(); }
    if (event.type === 'gust' && event.target) log(`≋ Gust — ${event.target} loses 2 power.`, 'gold');
  }
}

function playSelectedToLane(laneIndex) {
  if (ui.busy || state.phase !== 'playing' || ui.selected === null) return;
  const problem = canPlay(state, 'player', ui.selected, laneIndex);
  if (problem) { ui.hint = problem; draw(); return; }
  const events = playCard(state, 'player', ui.selected, laneIndex);
  state.stats.played += 1;
  ui.selected = null;
  ui.hint = 'Play another card, or END TURN to clash.';
  describeEvents(events, 'You');
  sfx.playCard();
  draw();
}

function redrawSelected() {
  if (ui.busy || ui.redrawUsed || state.phase !== 'playing') return;
  if (ui.selected === null) { ui.hint = 'Select a card first, then Redraw swaps it.'; draw(); return; }
  const [discarded] = state.player.hand.splice(ui.selected, 1);
  state.player.deck.unshift(discarded);
  drawCard(state.player);
  ui.selected = null;
  ui.redrawUsed = true;
  ui.hint = 'Swapped. One redraw per round — make it count.';
  log(`↻ You swap ${cardById(discarded).name} for a fresh card.`, '');
  sfx.draw();
  draw();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endTurn() {
  if (ui.busy || state.phase !== 'playing') return;
  ui.busy = true;
  ui.selected = null;
  ui.hint = 'Captain Vey studies the weather…';
  draw();
  await sleep(650);
  for (const move of planRivalTurn(state, rng)) {
    const handIndex = state.rival.hand.indexOf(move.cardId);
    if (handIndex < 0) continue;
    describeEvents(playCard(state, 'rival', handIndex, move.laneIndex), 'Vey');
    sfx.playCard();
    draw();
    await sleep(720);
  }
  ui.hint = '⚔ The lanes clash!';
  draw();
  await sleep(420);
  for (let laneIndex = 0; laneIndex < 3; laneIndex++) {
    const lane = state.lanes[laneIndex];
    if (!lane.player.length && !lane.rival.length) continue;
    ui.clashingLane = laneIndex;
    draw();
    await sleep(520);
    const before = { mine: laneTotal(lane, 'player'), theirs: laneTotal(lane, 'rival') };
    const result = resolveLane(state, laneIndex);
    const laneEl = els.lanes.children[laneIndex];
    const rect = laneEl?.getBoundingClientRect();
    const stageRect = document.getElementById('stage').getBoundingClientRect();
    const x = rect ? rect.left - stageRect.left + rect.width / 2 - 40 : 600;
    const y = rect ? rect.top - stageRect.top + 120 : 300;
    if (result.outcome === 'player') {
      log(`⚔ ${result.lane}: you win ${before.mine}–${before.theirs}, Vey takes ${result.damageToRival} damage!`, 'good');
      spawnFloater(els.floaters, x, y, `−${result.damageToRival} ♥ Vey`, '#9df0c2');
      sfx.clashWin();
    } else if (result.outcome === 'rival') {
      log(`⚔ ${result.lane}: Vey wins ${before.theirs}–${before.mine}, you take ${result.damageToPlayer} damage!`, 'bad');
      spawnFloater(els.floaters, x, y, `−${result.damageToPlayer} ♥ You`, '#ffb3c0');
      sfx.clashLose();
      sfx.hurt();
    } else {
      log(`⚔ ${result.lane}: tied ${before.mine}–${before.theirs} — both sides swept away.`, 'gold');
      spawnFloater(els.floaters, x, y, 'TIE — swept!', '#ffd98a');
      sfx.weather();
    }
    draw();
    await sleep(780);
  }
  ui.clashingLane = null;
  if (checkGameOver(state)) { finishMatch(); return; }
  startRound(state);
  ui.redrawUsed = false;
  ui.busy = false;
  ui.hint = `Round ${state.round}: weather rotated, lanterns refilled to ${state.player.maxMana}.`;
  log(`🌦 Round ${state.round} — weather rotates, you draw 2, lanterns refill.`, 'gold');
  if (checkGameOver(state)) { finishMatch(); return; }
  sfx.weather();
  draw();
}

function finishMatch() {
  ui.busy = false;
  ui.hint = '';
  if (state.winner === 'player') { sfx.win(); spawnConfetti(els.floaters); }
  else if (state.winner === 'rival') sfx.lose();
  draw();
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (state.phase === 'title' && (key === 'enter' || key === ' ')) { startMatch(); return; }
  if (key === 'm') { toggleMute(); return; }
  if (key === 'r') { restart(); return; }
  if (state.phase === 'over' && key === 'enter') { restart(); return; }
  if (state.phase !== 'playing' || ui.busy) return;
  if (/^[1-8]$/.test(key)) selectCard(Number(key) - 1);
  else if (key === 'q') playSelectedToLane(0);
  else if (key === 'w') playSelectedToLane(1);
  else if (key === 'e') playSelectedToLane(2);
  else if (key === 'enter') endTurn();
});

// Screenshot staging (?shot=table|title|win|loss&seed=N): a real, seeded
// mid-match position rendered by the same code a player sees — round 4,
// every lane contested, weather in three different suits, a card selected.
function stageShot(kind) {
  state = newGame(makeRng(seedFromQuery()), 'storm');
  if (kind === 'title') { state.phase = 'title'; draw(); return; }
  state.phase = 'playing';
  state.round = 4;
  state.player.life = 15;
  state.rival.life = 12;
  state.player.mana = 4;
  state.player.maxMana = 6;
  state.player.hand = ['sky-serpent', 'pearl-diver', 'thorn-fox', 'cloud-shepherd', 'cinder-moth'];
  state.rival.hand = ['forge-bear', 'gale-dancer', 'seed-sprite', 'storm-eel'];
  state.player.deck = state.player.deck.slice(0, 13);
  state.rival.deck = state.rival.deck.slice(0, 14);
  const place = (laneIndex, who, cardId, fatigue = 0) => {
    const inst = makeInstance(cardId);
    inst.fatigue = fatigue;
    state.lanes[laneIndex][who].push(inst);
  };
  state.lanes[0].weather = 'tide';
  state.lanes[1].weather = 'ember';
  state.lanes[2].weather = 'bloom';
  place(0, 'rival', 'kelp-warden');
  place(0, 'player', 'brine-hound');
  place(0, 'player', 'storm-eel', 1);
  place(1, 'rival', 'ash-phoenix');
  place(1, 'rival', 'cinder-moth');
  place(1, 'player', 'forge-bear');
  place(2, 'rival', 'thorn-fox', 1);
  place(2, 'player', 'moss-golem');
  place(2, 'player', 'seed-sprite');
  state.stats = { played: 11, laneWins: 5, damageDealt: 13, biggestLane: 11 };
  log('⚔ Cliff: Vey wins 9–6, you take 3 damage!', 'bad');
  log('🌦 Round 4 — weather rotates, you draw 2, lanterns refill.', 'gold');
  log('You play 🗿 Moss Golem → Grove.', 'good');
  log('Vey plays 🦅 Ash Phoenix → Cliff.', 'bad');
  log('✦ Surge — Vey draws a card.', 'gold');
  ui.selected = 0;
  ui.hint = 'Sky Serpent ready — click a glowing lane (Q/W/E).';
  if (kind === 'win' || kind === 'loss') {
    state.phase = 'over';
    state.winner = kind === 'win' ? 'player' : 'rival';
    state.rival.life = kind === 'win' ? 0 : 9;
    state.player.life = kind === 'win' ? 11 : 0;
    ui.selected = null;
    ui.hint = '';
  }
  draw();
}

// Exposed for playtesting and screenshot staging; harmless in normal play.
window.stormglass = { get state() { return state; }, startMatch, makeInstance };

const shot = shotFromQuery();
if (shot) stageShot(shot);
else draw();
