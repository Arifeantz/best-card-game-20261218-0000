// ai.js — Captain Vey, the rival. Her choices are readable: she shores up
// lanes she is losing, presses lanes she can flip, and banks big cards
// for the round their weather arrives. Difficulty adds foresight, not luck.
import { cardById } from './cards.js';
import { canPlay, effectivePower, laneTotal, nextWeather, weatherBonus } from './engine.js';

// Scores one hypothetical rival play. Positive means "worth the lanterns".
export function scorePlay(state, handIndex, laneIndex) {
  const lane = state.lanes[laneIndex];
  const card = cardById(state.rival.hand[handIndex]);
  const mine = laneTotal(lane, 'rival');
  const theirs = laneTotal(lane, 'player');
  const added = Math.max(0, card.power + weatherBonus(card.suit, lane.weather));
  const before = mine - theirs;
  const after = before + added;
  let score = added * 1.6 - card.cost * 0.55;
  if (before <= 0 && after > 0) score += 7 + after;          // flipping a lane
  if (before > 0) score += Math.min(after, 6) * 0.5;          // pressing a lead
  if (theirs === 0 && mine === 0) score += 2.5;               // claiming empty water
  if (card.keyword === 'surge') score += 2.2;
  if (card.keyword === 'mend') score += state.rival.life < 12 ? 3 : 0.8;
  if (card.keyword === 'gust' && lane.player.length) score += 3;
  if (card.keyword === 'pierce' && after > 0) score += 2.4;
  if (card.keyword === 'guard' && before < 0) score += 2.6;
  // Weather foresight: a card whose suit arrives next round is worth saving.
  if (state.difficulty !== 'calm' && card.suit === nextWeather(lane)
      && weatherBonus(card.suit, lane.weather) < 0) score -= 3.5;
  if (state.difficulty === 'tempest' && card.cost >= 5 && state.round < 3) score -= 2;
  return score;
}

// Returns the rival's whole turn as a list of {handIndex, laneIndex} moves,
// simulated against a shrinking hand so indices stay valid as she plays.
export function planRivalTurn(state, rng) {
  const moves = [];
  const simulatedHand = [...state.rival.hand];
  let mana = state.rival.mana;
  const laneCounts = state.lanes.map((lane) => lane.rival.length);
  const threshold = state.difficulty === 'calm' ? 2.4 : 0.6;
  for (let guard = 0; guard < 8; guard++) {
    let best = null;
    for (let h = 0; h < simulatedHand.length; h++) {
      const card = cardById(simulatedHand[h]);
      if (card.cost > mana) continue;
      for (let l = 0; l < 3; l++) {
        if (laneCounts[l] >= 3) continue;
        if (canPlay(state, 'rival', state.rival.hand.indexOf(simulatedHand[h]), l) && card.cost > state.rival.mana) continue;
        let score = scorePlay(state, state.rival.hand.indexOf(simulatedHand[h]), l);
        if (state.difficulty === 'calm') score += (rng() - 0.5) * 5;
        // Account for cards already planned into this lane.
        score -= moves.filter((m) => m.laneIndex === l).length * 1.8;
        if (!best || score > best.score) best = { handId: simulatedHand[h], laneIndex: l, score };
      }
    }
    if (!best || best.score < threshold) break;
    const card = cardById(best.handId);
    moves.push({ cardId: best.handId, laneIndex: best.laneIndex });
    simulatedHand.splice(simulatedHand.indexOf(best.handId), 1);
    mana -= card.cost;
    laneCounts[best.laneIndex] += 1;
  }
  return moves;
}

export function rivalIntentText(state) {
  const losing = state.lanes.filter((lane) => laneTotal(lane, 'rival') < laneTotal(lane, 'player'));
  if (state.rival.life <= 8) return 'Captain Vey is cornered — expect her biggest cards now.';
  if (losing.length >= 2) return `Vey is losing ${losing.map((l) => l.name).join(' and ')} — she will shore those up.`;
  if (losing.length === 1) return `Vey eyes the ${losing[0].name}. She hates losing a lane she can flip.`;
  return 'Vey leads or ties everywhere — she may bank cards for next weather.';
}

export function strongestInLane(lane, who) {
  if (!lane[who].length) return null;
  return lane[who].reduce((a, b) => (effectivePower(a, lane) >= effectivePower(b, lane) ? a : b));
}
