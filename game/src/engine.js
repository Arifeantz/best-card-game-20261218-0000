// engine.js — pure rules of Stormglass Duels: lanes, weather, clash maths.
// Three lanes (Harbour, Cliff, Grove) each carry a weather-suit that
// rotates every round. Matching suit +2 power, suit the weather beats -1.
import { SUITS, SUIT_ORDER, buildDeck, cardById } from './cards.js';

export const LANES = [
  { id: 'harbour', name: 'Harbour', icon: '⚓' },
  { id: 'cliff', name: 'Cliff', icon: '⛰' },
  { id: 'grove', name: 'Grove', icon: '🌲' },
];
export const MAX_ROUNDS = 9;
export const START_LIFE = 24;
export const LANE_CAPACITY = 3;

let uidCounter = 1;
export function makeInstance(cardId) {
  return { uid: uidCounter++, cardId, fatigue: 0, gusted: 0, justPlayed: false };
}

export function newGame(rng, difficulty = 'storm') {
  const player = { life: START_LIFE, deck: buildDeck(rng), hand: [], mana: 3, maxMana: 3 };
  // Vey answers with full information, so she starts one lantern behind:
  // the first move is the player's compensation for being read.
  const rival = { life: START_LIFE + (difficulty === 'tempest' ? 4 : 0), deck: buildDeck(rng), hand: [], mana: 2, maxMana: 2 };
  for (let i = 0; i < 5; i++) { drawCard(player); drawCard(rival); }
  return {
    phase: 'title',
    difficulty,
    round: 1,
    player,
    rival,
    lanes: LANES.map((lane, i) => ({
      ...lane,
      weather: SUIT_ORDER[(i + Math.floor(rng() * 4)) % 4],
      player: [],
      rival: [],
    })),
    log: [],
    winner: null,
    stats: { played: 0, laneWins: 0, damageDealt: 0, biggestLane: 0 },
  };
}

export function drawCard(side) {
  if (side.deck.length === 0 || side.hand.length >= 8) return null;
  const id = side.deck.pop();
  side.hand.push(id);
  return id;
}

export function weatherBonus(cardSuit, weather) {
  if (cardSuit === weather) return 2;
  if (SUITS[weather].beats === cardSuit) return -1;
  return 0;
}

export function effectivePower(instance, lane) {
  const card = cardById(instance.cardId);
  const raw = card.power + weatherBonus(card.suit, lane.weather) - instance.fatigue - instance.gusted;
  return Math.max(0, raw);
}

export function laneTotal(lane, who) {
  return lane[who].reduce((sum, inst) => sum + effectivePower(inst, lane), 0);
}

export function canPlay(state, who, handIndex, laneIndex) {
  const side = state[who];
  const card = cardById(side.hand[handIndex]);
  if (!card) return 'No card there.';
  if (card.cost > side.mana) return `Needs ${card.cost} lanterns — you have ${side.mana}.`;
  if (state.lanes[laneIndex][who].length >= LANE_CAPACITY) return 'That lane is full (3 cards).';
  return null;
}

// Plays a card, applying its keyword. Returns an event list for the UI/log.
export function playCard(state, who, handIndex, laneIndex) {
  const side = state[who];
  const foe = who === 'player' ? state.rival : state.player;
  const lane = state.lanes[laneIndex];
  const cardId = side.hand.splice(handIndex, 1)[0];
  const card = cardById(cardId);
  side.mana -= card.cost;
  const instance = makeInstance(cardId);
  instance.justPlayed = true;
  lane[who].push(instance);
  const events = [{ type: 'played', who, card, lane: lane.name }];
  if (card.keyword === 'surge') {
    const drawn = drawCard(side);
    events.push({ type: 'surge', who, drawn: drawn ? cardById(drawn).name : null });
  } else if (card.keyword === 'mend') {
    side.life = Math.min(START_LIFE + 4, side.life + 2);
    events.push({ type: 'mend', who });
  } else if (card.keyword === 'gust') {
    const foeLane = lane[who === 'player' ? 'rival' : 'player'];
    if (foeLane.length) {
      const target = foeLane.reduce((a, b) => (effectivePower(a, lane) >= effectivePower(b, lane) ? a : b));
      target.gusted += 2;
      events.push({ type: 'gust', who, target: cardById(target.cardId).name });
    }
  }
  void foe;
  return events;
}

// Resolves one lane clash. Winner deals the power difference (plus Pierce,
// minus Guard) to the loser's life. Winning cards stay but tire (-1);
// losing cards are swept away. A tie sweeps both sides.
export function resolveLane(state, laneIndex) {
  const lane = state.lanes[laneIndex];
  const mine = laneTotal(lane, 'player');
  const theirs = laneTotal(lane, 'rival');
  const result = { lane: lane.name, mine, theirs, damageToPlayer: 0, damageToRival: 0, outcome: 'tie' };
  if (mine === theirs) {
    lane.player = [];
    lane.rival = [];
    return result;
  }
  const winner = mine > theirs ? 'player' : 'rival';
  const loser = winner === 'player' ? 'rival' : 'player';
  let damage = Math.abs(mine - theirs);
  damage += lane[winner].filter((i) => cardById(i.cardId).keyword === 'pierce').length * 2;
  damage -= lane[loser].filter((i) => cardById(i.cardId).keyword === 'guard').length * 2;
  // A lane can never deal more than 5: claiming empty water hurts, but
  // one unopposed legend cannot end the duel in a single clash.
  damage = Math.min(5, Math.max(0, damage));
  state[loser].life -= damage;
  if (winner === 'player') {
    result.damageToRival = damage;
    state.stats.laneWins += 1;
    state.stats.damageDealt += damage;
    state.stats.biggestLane = Math.max(state.stats.biggestLane, mine);
  } else {
    result.damageToPlayer = damage;
  }
  result.outcome = winner;
  // Winners hold the lane but tire fast (+2 fatigue), so a snowball
  // melts in about two rounds unless its owner keeps feeding it.
  for (const inst of lane[winner]) { inst.fatigue += 2; inst.gusted = 0; }
  lane[loser] = [];
  return result;
}

export function rotateWeather(state) {
  for (const lane of state.lanes) {
    const next = (SUIT_ORDER.indexOf(lane.weather) + 1) % SUIT_ORDER.length;
    lane.weather = SUIT_ORDER[next];
  }
}

export function nextWeather(lane) {
  return SUIT_ORDER[(SUIT_ORDER.indexOf(lane.weather) + 1) % SUIT_ORDER.length];
}

export function startRound(state) {
  state.round += 1;
  rotateWeather(state);
  for (const who of ['player', 'rival']) {
    const side = state[who];
    side.maxMana = who === 'player' ? Math.min(8, 2 + state.round) : Math.min(7, 1 + state.round);
    side.mana = side.maxMana;
    drawCard(side);
    drawCard(side);
    for (const lane of state.lanes) for (const inst of lane[who]) inst.justPlayed = false;
  }
}

export function checkGameOver(state) {
  if (state.rival.life <= 0 && state.player.life <= 0) state.winner = 'draw';
  else if (state.rival.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'rival';
  else if (state.round > MAX_ROUNDS) {
    state.winner = state.player.life === state.rival.life ? 'draw'
      : state.player.life > state.rival.life ? 'player' : 'rival';
  }
  if (state.winner) state.phase = 'over';
  return state.winner;
}
