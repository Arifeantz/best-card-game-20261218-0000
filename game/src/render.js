// render.js — draws the title screen, the table, cards and result panel.
// Everything is DOM so card text stays crisp at any screenshot size.
import { SUITS, SUIT_ORDER, KEYWORDS, cardById } from './cards.js';
import { MAX_ROUNDS, START_LIFE, effectivePower, laneTotal, nextWeather, weatherBonus } from './engine.js';
import { rivalIntentText } from './ai.js';

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function suitChip(suitId) {
  const suit = SUITS[suitId];
  return `<span class="suit-chip" style="background:${suit.deep}">${suit.icon} ${suit.name}</span>`;
}

// One card face. delta shows the weather adjustment (+2 / -1) when in a lane.
export function cardHtml(cardId, options = {}) {
  const card = cardById(cardId);
  const suit = SUITS[card.suit];
  const keyword = KEYWORDS[card.keyword];
  const power = options.power ?? card.power;
  const delta = options.delta ?? 0;
  const classes = ['card', options.small ? 'small' : '', options.selected ? 'selected' : '',
    options.unaffordable ? 'unaffordable' : '', options.justPlayed ? 'just-played' : '',
    options.tired ? 'tired' : ''].join(' ');
  const deltaHtml = delta !== 0 ? `<span class="delta">${delta > 0 ? '+' : ''}${delta}</span>` : '';
  const keywordHtml = card.keyword === 'none'
    ? '<div class="keyword">No trick — just muscle.</div>'
    : `<div class="keyword"><b>${keyword.icon} ${keyword.name}</b> — ${keyword.text}</div>`;
  return `<article class="${classes}" data-card="${card.id}"
      style="--suit:${suit.color};--suit-deep:${suit.deep};${options.style ?? ''}"
      title="${esc(card.name)} — ${suit.name}, cost ${card.cost}, power ${card.power}">
    <div class="cost" title="Cost in lanterns">${card.cost}</div>
    ${options.hotkey ? `<div class="hotkey">${options.hotkey}</div>` : ''}
    <div class="card-name">${esc(card.name)}</div>
    <div class="art"><span>${card.art}</span><span class="suit-glyph">${suit.icon}</span></div>
    <div class="suit-line">${suit.icon} ${suit.name.toUpperCase()} ${suit.icon}</div>
    ${keywordHtml}
    <div class="flavour">“${esc(card.flavour)}”</div>
    <div class="power-badge" title="Clash power">${power}${deltaHtml}</div>
  </article>`;
}

export function cardBackHtml(tilt = 0) {
  return `<div class="card-back" style="--tilt:${tilt}deg">✦</div>`;
}

const SHOWCASE = ['glass-whale', 'ash-phoenix', 'elder-treant', 'tempest-queen'];

export function renderTitle(el, difficulty) {
  const ring = SUIT_ORDER.map((id) => {
    const suit = SUITS[id];
    return `${suitChip(id)} <span style="color:#9fc9d8">${suit.verb}</span>`;
  }).join(' → ') + ` → ${suitChip('tide')}`;
  el.innerHTML = `
    <div class="eyebrow">A lane-duelling card game of shifting weather</div>
    <h1 class="game-title">STORMGLASS<br>DUELS</h1>
    <p class="tagline">Three lanes. Four weathers. The sky changes its mind every round —<br>
    play the suit the weather loves, or watch it drown.</p>
    <div class="title-cards">
      ${SHOWCASE.map((id, i) => cardHtml(id, { style: `--tilt:${(i - 1.5) * 4}deg;--delay:${i * 0.35}s` })).join('')}
    </div>
    <div class="howto">
      <div class="step"><b>1 · Spend lanterns 🏮</b>Click a card in your hand (or press 1–8), then click a lane — Harbour, Cliff or Grove. Big cards cost more lanterns; you gain one every round.</div>
      <div class="step"><b>2 · Read the weather 🌦</b>Each lane has a weather-suit: matching cards get <b style="display:inline">+2 power</b>, the suit it beats gets −1. Weather rotates every round — the forecast is printed on the lane.</div>
      <div class="step"><b>3 · Win the clash ⚔</b>End your turn and Captain Vey answers. Higher lane total deals the difference to the loser's life. Winners stay but tire fast (−2); losers are swept away. First to 0 life falls — or lead after ${MAX_ROUNDS} rounds.</div>
    </div>
    <div class="weather-ring">${ring}</div>
    <div class="title-controls">
      <div class="difficulty" role="group" aria-label="Difficulty">
        ${[['calm', '🌤 Calm'], ['storm', '🌦 Storm'], ['tempest', '⛈ Tempest']].map(([id, label]) =>
          `<button data-difficulty="${id}" class="${difficulty === id ? 'chosen' : ''}">${label}</button>`).join('')}
      </div>
      <button class="play-button" id="play">⚔ &nbsp;Duel Captain Vey</button>
    </div>
    <p class="keys-hint"><kbd>1</kbd>–<kbd>8</kbd> pick card · <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> play to lane · <kbd>Enter</kbd> end turn · <kbd>M</kbd> mute · <kbd>R</kbd> restart</p>`;
}

function lifeBox(who, label, side) {
  const pct = Math.max(0, Math.min(100, (side.life / (START_LIFE + 4)) * 100));
  return `<div class="life-box ${who}">
    <div class="who"><span>${label}</span><span>hand ${side.hand.length} · deck ${side.deck.length}</span></div>
    <div class="life-num">♥ ${side.life}<small> life</small></div>
    <div class="life-bar"><i style="width:${pct}%"></i></div>
  </div>`;
}

export function renderHud(el, state, ui) {
  const lanterns = '🏮'.repeat(state.player.mana) + '·'.repeat(Math.max(0, state.player.maxMana - state.player.mana));
  el.innerHTML = `
    <div class="hud-title">STORMGLASS DUELS<small>weather flips every suit</small></div>
    ${lifeBox('rival', '⛈ Capt. Vey', state.rival)}
    <div class="round-box">ROUND <b>${Math.min(state.round, MAX_ROUNDS)}</b> of ${MAX_ROUNDS}<br>
      <span style="font-size:14.5px">weather rotates after the clash</span></div>
    ${lifeBox('player', '🧭 You', state.player)}
    <div class="mana-row">Your lanterns<br><span class="lanterns">${lanterns}</span> <b>${state.player.mana}/${state.player.maxMana}</b></div>
    <div class="intent">🔭 ${esc(rivalIntentText(state))}</div>
    <div id="log">${state.log.slice(-6).map((line) => `<div class="${line.kind}">${esc(line.text)}</div>`).join('')}</div>
    <div class="hint-line">${esc(ui.hint)}</div>
    <button id="end-turn" ${ui.busy || state.phase !== 'playing' ? 'disabled' : ''}>${ui.busy ? '🌦 Vey is playing…' : '⚔ END TURN — CLASH!'}</button>
    <div class="hud-buttons">
      <button id="redraw" ${ui.busy || ui.redrawUsed ? 'disabled' : ''} title="Discard your selected card and draw (once per round)">↻ Redraw</button>
      <button id="mute">${ui.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      <button id="restart">↺ Restart</button>
    </div>`;
}

const LANE_TINTS = {
  tide: ['rgba(11,94,122,.88)', 'rgba(6,44,66,.94)'],
  ember: ['rgba(143,47,16,.88)', 'rgba(66,22,8,.94)'],
  bloom: ['rgba(46,107,30,.88)', 'rgba(20,52,16,.94)'],
  gale: ['rgba(91,58,158,.88)', 'rgba(42,26,80,.94)'],
};

export function renderLanes(el, state, ui) {
  el.innerHTML = state.lanes.map((lane, laneIndex) => {
    const suit = SUITS[lane.weather];
    const forecast = SUITS[nextWeather(lane)];
    const mine = laneTotal(lane, 'player');
    const theirs = laneTotal(lane, 'rival');
    const cards = (who) => lane[who].map((inst) => {
      const card = cardById(inst.cardId);
      return cardHtml(inst.cardId, {
        small: true,
        power: effectivePower(inst, lane),
        delta: weatherBonus(card.suit, lane.weather) - inst.fatigue - inst.gusted,
        justPlayed: inst.justPlayed,
        tired: inst.fatigue > 0,
      });
    }).join('');
    const targetable = ui.selected !== null && !ui.busy && lane.player.length < 3;
    return `<section class="lane ${targetable ? 'targetable' : ''} ${ui.clashingLane === laneIndex ? 'clashing' : ''}"
        data-lane="${laneIndex}" style="--lane-top:${LANE_TINTS[lane.weather][0]};--lane-bottom:${LANE_TINTS[lane.weather][1]}">
      <div class="lane-weather" style="background:${suit.deep}">
        <div class="lane-name">${lane.icon} ${lane.name} lane · key ${'QWE'[laneIndex]}</div>
        <div class="weather-name">${suit.icon} ${suit.name} weather</div>
        <div class="weather-rule">${suit.name} cards <b>+2</b> · ${SUITS[suit.beats].name} cards <b>−1</b></div>
      </div>
      <div class="lane-cards rival-cards">${cards('rival')}</div>
      <div class="vs-bar">
        <span class="vs-score rival ${theirs > mine ? 'winning' : ''}">${theirs}</span>
        <span class="vs-word">⚔ CLASH ⚔</span>
        <span class="vs-score player ${mine > theirs ? 'winning' : ''}">${mine}</span>
      </div>
      <div class="lane-cards player-cards">${cards('player')}</div>
      <div class="lane-forecast">forecast → ${forecast.icon} <b>${forecast.name}</b> weather next round</div>
    </section>`;
  }).join('');
}

export function renderRows(rivalEl, playerEl, state, ui) {
  const backs = state.rival.hand.map((_, i) => cardBackHtml((i - state.rival.hand.length / 2) * 3)).join('');
  rivalEl.innerHTML = `
    <div class="row-label">Captain Vey's hand</div>
    <div class="hand">${backs || '<span style="font-style:italic;color:#9fc9d8">her hand is empty…</span>'}</div>
    <div class="deck-pile">${cardBackHtml(0)}her deck · ${state.rival.deck.length}</div>`;
  const hand = state.player.hand.map((cardId, i) => cardHtml(cardId, {
    hotkey: String(i + 1),
    selected: ui.selected === i,
    unaffordable: cardById(cardId).cost > state.player.mana,
  })).join('');
  playerEl.innerHTML = `
    <div class="row-label">Your hand — click a card</div>
    <div class="hand" id="player-hand">${hand || '<span style="font-style:italic">No cards — end the turn to draw.</span>'}</div>
    <div class="deck-pile">${cardBackHtml(0)}your deck · ${state.player.deck.length}</div>`;
}

export function renderResult(el, state) {
  const won = state.winner === 'player';
  const draw = state.winner === 'draw';
  const icon = draw ? '🤝' : won ? '🏆' : '🌊';
  const heading = draw ? 'A DRAWN STORM' : won ? 'YOU WIN!' : 'VEY WINS';
  const story = draw
    ? 'Both lanterns gutter out together. The sea keeps its secret — duel again?'
    : won
      ? `Captain Vey's last lantern drowns in the ${state.lanes[1].name} surf. The harbour cheers your name, Storm-Reader!`
      : 'Your lanterns sink one by one. Captain Vey tips her hat: “Read the weather, dear — then read me.”';
  el.innerHTML = `<div class="result-panel">
    <div class="result-icon">${icon}</div>
    <h2>${heading}</h2>
    <p>${story}</p>
    <p style="margin-top:8px">Final life — <b style="color:#9df0c2">You ♥ ${Math.max(0, state.player.life)}</b>
       vs <b style="color:#ffb3c0">Captain Vey ♥ ${Math.max(0, state.rival.life)}</b>
       · ${Math.min(state.round, MAX_ROUNDS)} rounds</p>
    <div class="result-stats">
      <div><b>${state.stats.played}</b><span>cards played</span></div>
      <div><b>${state.stats.laneWins}</b><span>lanes won</span></div>
      <div><b>${state.stats.damageDealt}</b><span>damage dealt</span></div>
      <div><b>${state.stats.biggestLane}</b><span>biggest lane</span></div>
    </div>
    <button class="play-button" id="rematch">↺ &nbsp;Rematch</button>
    <p class="keys-hint">press <kbd>R</kbd> or <kbd>Enter</kbd> for a rematch</p>
  </div>`;
}

export function spawnFloater(layer, x, y, text, color) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

export function spawnConfetti(layer) {
  const colors = ['#ffd98a', '#27b6d9', '#ff7a3c', '#7ed957', '#c9a7ff'];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti';
    piece.style.left = `${Math.random() * 1260}px`;
    piece.style.top = `${-30 - Math.random() * 160}px`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.7}s`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 3800);
  }
}
