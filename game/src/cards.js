// cards.js — the four weather-suits and every card in Stormglass Duels.
// Suits beat each other in a ring: Tide douses Ember, Ember burns Bloom,
// Bloom roots Gale, Gale scatters Tide. Lane weather boosts its own suit.
export const SUITS = {
  tide:  { name: 'Tide',  icon: '≈', color: '#27b6d9', deep: '#0b5e7a', beats: 'ember', verb: 'douses' },
  ember: { name: 'Ember', icon: '▲', color: '#ff7a3c', deep: '#8f2f10', beats: 'bloom', verb: 'burns' },
  bloom: { name: 'Bloom', icon: '✿', color: '#7ed957', deep: '#2e6b1e', beats: 'gale',  verb: 'roots' },
  gale:  { name: 'Gale',  icon: '◎', color: '#c9a7ff', deep: '#5b3a9e', beats: 'tide',  verb: 'scatters' },
};
export const SUIT_ORDER = ['tide', 'ember', 'bloom', 'gale'];

export const KEYWORDS = {
  surge:  { name: 'Surge',  icon: '✦', text: 'Draw a card when played.' },
  mend:   { name: 'Mend',   icon: '✚', text: 'Restore 2 life when played.' },
  guard:  { name: 'Guard',  icon: '⛨', text: 'This lane deals 2 less damage to you.' },
  pierce: { name: 'Pierce', icon: '➤', text: '+2 damage when this lane wins.' },
  gust:   { name: 'Gust',   icon: '≋', text: 'Strongest enemy here loses 2 power.' },
  none:   { name: '',       icon: '',  text: '' },
};

// cost = lanterns, power = clash strength before weather. art = glyph scene.
export const CARD_POOL = [
  { id: 'brine-hound',   name: 'Brine Hound',    suit: 'tide',  cost: 1, power: 2, keyword: 'none',   art: '🐕', flavour: 'It fetches shipwrecks.' },
  { id: 'pearl-diver',   name: 'Pearl Diver',    suit: 'tide',  cost: 2, power: 2, keyword: 'surge',  art: '🤿', flavour: 'One breath, three treasures.' },
  { id: 'kelp-warden',   name: 'Kelp Warden',    suit: 'tide',  cost: 2, power: 3, keyword: 'guard',  art: '🌿', flavour: 'The harbour gate is a garden.' },
  { id: 'storm-eel',     name: 'Storm Eel',      suit: 'tide',  cost: 3, power: 4, keyword: 'pierce', art: '⚡', flavour: 'Lightning, but it swims.' },
  { id: 'glass-whale',   name: 'Glass Whale',    suit: 'tide',  cost: 5, power: 7, keyword: 'mend',   art: '🐋', flavour: 'You can see its kind heart.' },
  { id: 'cinder-moth',   name: 'Cinder Moth',    suit: 'ember', cost: 1, power: 2, keyword: 'none',   art: '🦋', flavour: 'Drawn to every lantern.' },
  { id: 'coal-imp',      name: 'Coal Imp',       suit: 'ember', cost: 2, power: 3, keyword: 'gust',   art: '👹', flavour: 'It fans what it should douse.' },
  { id: 'forge-bear',    name: 'Forge Bear',     suit: 'ember', cost: 3, power: 4, keyword: 'guard',  art: '🐻', flavour: 'Hammer, anvil, hug.' },
  { id: 'ash-phoenix',   name: 'Ash Phoenix',    suit: 'ember', cost: 4, power: 5, keyword: 'surge',  art: '🦅', flavour: 'Retirement never sticks.' },
  { id: 'magma-tortoise',name: 'Magma Tortoise', suit: 'ember', cost: 5, power: 8, keyword: 'none',   art: '🐢', flavour: 'Slow. Geologically slow.' },
  { id: 'seed-sprite',   name: 'Seed Sprite',    suit: 'bloom', cost: 1, power: 1, keyword: 'mend',   art: '🧚', flavour: 'Plants apologies everywhere.' },
  { id: 'thorn-fox',     name: 'Thorn Fox',      suit: 'bloom', cost: 2, power: 3, keyword: 'pierce', art: '🦊', flavour: 'Every rose has a getaway plan.' },
  { id: 'moss-golem',    name: 'Moss Golem',     suit: 'bloom', cost: 3, power: 5, keyword: 'guard',  art: '🗿', flavour: 'A hill that decided to help.' },
  { id: 'orchard-witch', name: 'Orchard Witch',  suit: 'bloom', cost: 4, power: 4, keyword: 'surge',  art: '🍎', flavour: 'Her apples know things.' },
  { id: 'elder-treant',  name: 'Elder Treant',   suit: 'bloom', cost: 6, power: 9, keyword: 'mend',   art: '🌳', flavour: 'It remembers the first rain.' },
  { id: 'kite-runner',   name: 'Kite Runner',    suit: 'gale',  cost: 1, power: 2, keyword: 'gust',   art: '🪁', flavour: 'Faster than the forecast.' },
  { id: 'cloud-shepherd',name: 'Cloud Shepherd', suit: 'gale',  cost: 2, power: 2, keyword: 'mend',   art: '☁️', flavour: 'Counts sheep. All of them.' },
  { id: 'gale-dancer',   name: 'Gale Dancer',    suit: 'gale',  cost: 3, power: 4, keyword: 'pierce', art: '💃', flavour: 'The wind follows her lead.' },
  { id: 'sky-serpent',   name: 'Sky Serpent',    suit: 'gale',  cost: 4, power: 6, keyword: 'none',   art: '🐉', flavour: 'Thunder is just its applause.' },
  { id: 'tempest-queen', name: 'Tempest Queen',  suit: 'gale',  cost: 6, power: 8, keyword: 'gust',   art: '👑', flavour: 'Every storm bows first.' },
];

export function cardById(id) {
  return CARD_POOL.find((c) => c.id === id);
}

// A 28-card deck: two copies of the cheap cards, one of the legends.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    deck.push(card.id);
    if (card.cost <= 3) deck.push(card.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
