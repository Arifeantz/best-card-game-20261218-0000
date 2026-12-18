// rng.js — tiny seeded random source so screenshot seeds are reproducible.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function seedFromQuery() {
  const params = new URLSearchParams(location.search);
  const seed = Number.parseInt(params.get('seed') ?? '', 10);
  return Number.isFinite(seed) ? seed : Math.floor(Math.random() * 1e9);
}

export function shotFromQuery() {
  return new URLSearchParams(location.search).get('shot');
}
