// Tunable game content. Rules read these tables and never hard-code the numbers.

// The court is larger than the screen. The camera shows a `view`-sized part of
// it around the warden. Landmarks are drawn now and come alive in later steps.
export const court = {
  width: 2000,
  height: 1100,
  view: { width: 1000, height: 490 },
  // The gate to the throne garden, in the north wall.
  gate: { x: 1000, y: 0 },
  // The Gardener's grave, at the end of a side path.
  grave: { x: 1780, y: 860 },
}

// Every spell shares one set of stats; a spell ignores the ones it has no use for.
export type Stats = {
  cooldown: number
  damage: number
  // Reach in pixels: witchfire range, blade length, toll radius.
  range: number
  // Half-width of the moon blade swing, in degrees.
  arc: number
  // How far the funeral toll pushes foes away, in pixels.
  knockback: number
  // How fast the firefly spirits circle, in degrees per second.
  spin: number
}

export const spellIds = ['witchfire', 'moonblade', 'toll', 'seeds', 'fireflies'] as const
export type SpellId = (typeof spellIds)[number]

export const spells: Record<SpellId, Stats> = {
  // A spark at the nearest foe in range.
  witchfire: { cooldown: 0.19, damage: 1, range: 145, arc: 0, knockback: 0, spin: 0 },
  // A swing at the nearest foe that cuts every foe beside it.
  moonblade: { cooldown: 0.7, damage: 5, range: 105, arc: 60, knockback: 0, spin: 0 },
  // A bell stroke that hurts and pushes back every foe around the hero.
  toll: { cooldown: 1, damage: 5, range: 100, arc: 0, knockback: 60, spin: 0 },
  // A seed dropped behind a moving hero every `cooldown`; it bursts under the
  // first foe to reach it and burns everything within `range`.
  seeds: { cooldown: 1, damage: 4, range: 66, arc: 0, knockback: 0, spin: 0 },
  // Spirits circling at `range`; one stings a foe it crosses, and the same foe
  // again only after `cooldown`.
  fireflies: { cooldown: 0.4, damage: 6, range: 84, arc: 0, knockback: 0, spin: 190 },
}

// A seed waits `life` seconds for a foe to come within `trigger` pixels.
export const seedRule = { trigger: 34, life: 14 }
// How many spirits circle the hero and how close one must pass to sting.
// The swarm breathes: as it turns it draws in towards the hero by `dip` of
// its range and flies out again, once every pi / `breath` radians of its turn,
// so it also stings foes that have come up close.
export const fireflyRule = { count: 4, hit: 32, dip: 0.6, breath: 0.6 }

// Each hero starts with one spell and has one gift that no card can give.
export const heroIds = ['warden', 'duelist', 'ringer'] as const
export type HeroId = (typeof heroIds)[number]
export type Hero = {
  spell: SpellId
  // Movement speed in pixels per second.
  speed: number
  // Every `chain`-th witchfire spark leaps to a foe within `chainRange` of the target. 0 = never.
  chain: number
  chainRange: number
  // Multiplies how far the funeral toll pushes foes.
  knockback: number
  // How many bosses must be felled in one run to open the hero; 0 for the
  // hero available from the start.
  opens: number
  // The relic the hero may start with once a run has been won with them.
  variant: RelicId
}

export const heroes: Record<HeroId, Hero> = {
  warden: { spell: 'witchfire', speed: 160, chain: 3, chainRange: 120, knockback: 1, opens: 0, variant: 'beads' },
  duelist: { spell: 'moonblade', speed: 190, chain: 0, chainRange: 0, knockback: 1, opens: 2, variant: 'boots' },
  ringer: { spell: 'toll', speed: 160, chain: 0, chainRange: 0, knockback: 1.6, opens: 1, variant: 'cloak' },
}

// A hero can hold `slots` spells. A level-up shows `cards` cards, at most
// `learnCards` of them new spells while a slot is free.
export const loadout = { slots: 3, cards: 3, learnCards: 2 }

// Experience needed to leave level 1, and how much more each later level asks.
export const leveling = { first: 6, growth: 6 }

// Three difficulties, opened one by one by winning. `toughness` multiplies
// the health of every foe. With `flankEvery`, every such group of a wave is
// matched by a second one from the opposite side. `early` moves the start of
// every wave that many seconds forward, so later waves overlap earlier ones.
export const difficulties = [
  { toughness: 1, flankEvery: 0, early: 0 },
  { toughness: 1.35, flankEvery: 3, early: 0 },
  { toughness: 1.45, flankEvery: 3, early: 20 },
]

// A boss comes every `every` seconds, in this order; the last one ends the
// run. The count to the next boss stands still while a boss is in the court.
export const bossRule = { every: 180 }
export const bossIds = ['mass', 'sentinel', 'retinue', 'guard', 'duchess'] as const
export type BossId = (typeof bossIds)[number]

export const foeKinds = [
  'briarling', 'marked', 'boar', 'archer', 'knight', 'moth', 'mass', 'sentinel', 'retinue', 'guard', 'portal',
  'duchess',
] as const
export type FoeKind = (typeof foeKinds)[number]

// Later foes are tougher and quicker: each value grows per second of the run.
// `reach` is how close a foe must be to wound the warden; `ember` is the
// experience it leaves.
type FoeStats = {
  health: number
  healthGrowth: number
  speed: number
  speedSpread: number
  speedGrowth: number
  reach: number
  ember: number
}

export const foes: Record<FoeKind, FoeStats> = {
  // Crawls straight at the warden.
  briarling: { health: 3, healthGrowth: 0.03, speed: 95, speedSpread: 15, speedGrowth: 0.03, reach: 18, ember: 1 },
  // A marked briarling: slower, much tougher, and it carries a reliquary.
  marked: { health: 26, healthGrowth: 0.12, speed: 78, speedSpread: 8, speedGrowth: 0.04, reach: 22, ember: 3 },
  // Walks up, paws the ground, then charges down a marked lane.
  boar: { health: 19, healthGrowth: 0.08, speed: 70, speedSpread: 10, speedGrowth: 0.05, reach: 26, ember: 4 },
  // Stops at a distance, takes aim, then looses a volley along the aimed line.
  archer: { health: 9, healthGrowth: 0.04, speed: 85, speedSpread: 10, speedGrowth: 0.05, reach: 18, ember: 3 },
  // A stone knight: slow and very hard to wear down.
  knight: { health: 80, healthGrowth: 0.1, speed: 58, speedSpread: 6, speedGrowth: 0.02, reach: 26, ember: 6 },
  // A healer moth: frail, hangs back and mends the most wounded foe near it.
  moth: { health: 12, healthGrowth: 0.02, speed: 105, speedSpread: 10, speedGrowth: 0, reach: 16, ember: 4 },
  // The Briar Mass rolls after the warden and swallows briarlings (see massRule).
  // The Sleepless Warder falls and rises again (see warderRule); its health is for one life.
  // The Stone Retinue comes as one great guardian and breaks apart (see retinueRule,
  // which holds the numbers of every generation; these are the first one's).
  // The Candle Guard is five rooted archers (see guardRule); these numbers are for one of them.
  mass: { health: 200, healthGrowth: 0, speed: 62, speedSpread: 0, speedGrowth: 0, reach: 34, ember: 12 },
  sentinel: { health: 380, healthGrowth: 0, speed: 78, speedSpread: 0, speedGrowth: 0, reach: 32, ember: 14 },
  retinue: { health: 1100, healthGrowth: 0, speed: 66, speedSpread: 0, speedGrowth: 0, reach: 38, ember: 8 },
  guard: { health: 650, healthGrowth: 0, speed: 0, speedSpread: 0, speedGrowth: 0, reach: 24, ember: 5 },
  // A sprouted gate of the Duchess is rooted and harmless to the touch; she walks
  // at her own pace (see duelRule). She leaves no ember.
  portal: { health: 90, healthGrowth: 0, speed: 0, speedSpread: 0, speedGrowth: 0, reach: 0, ember: 2 },
  duchess: { health: 6000, healthGrowth: 0, speed: 0, speedSpread: 0, speedGrowth: 0, reach: 36, ember: 0 },
}

// The Briar Mass swallows every foe of the kinds in `eats` that it rolls over,
// one per `pause` seconds and `cap` at most. Each one adds `health` and
// `reach` and takes `slow` off its speed, so a grown mass can be walked
// around; every `biteEvery` swallowed its touch takes one more pip of armor.
export const massRule = {
  eats: ['briarling'] as FoeKind[],
  cap: 12,
  pause: 0.5,
  health: 10,
  reach: 2,
  slow: 2.5,
  biteEvery: 8,
}

// The Sleepless Warder has `lives` lives. Felled with a life to spare, it lies
// for `rest` seconds where it fell, out of reach of every spell, then rises
// with full health and `quicken` of its first speed added for each fall.
export const warderRule = { lives: 3, rest: 3, quicken: 0.3 }

// The Stone Retinue has three generations. A shard of one generation, when
// banished, breaks into `shards` of the next, thrown `fling` seconds outward
// at `flingSpeed` from where it stood. The fight is won when none is left.
export const retinueRule = {
  tiers: [
    { health: 1100, speed: 66, reach: 38, ember: 8, shards: 3 },
    { health: 300, speed: 98, reach: 26, ember: 3, shards: 6 },
    { health: 60, speed: 136, reach: 16, ember: 1, shards: 0 },
  ],
  fling: 0.3,
  flingSpeed: 260,
}

// The Candle Guard: `count` archers take their posts in a ring of `radius`
// around the warden and never move. Only the one whose candle is lit can be
// aimed at or hurt; when it is banished the next in the ring is lit. They
// shoot in turn, one every `turn` seconds after the first `opening`: the
// archer aims for `windup` seconds along a marked line, then looses one bolt.
export const guardRule = {
  count: 5,
  radius: 215,
  // How far the ring is kept from the walls.
  margin: 40,
  opening: 1.6,
  turn: 0.5,
  windup: 0.75,
  boltSpeed: 300,
  boltReach: 620,
}

// Felling a boss blesses one learned spell.
export const blessings = {
  // Witchfire: foes within `radius` of the target take `share` of the spark.
  witchfire: { radius: 60, share: 0.5 },
  // Moon blade: the swing lingers for `life` seconds, cutting again every `beat` for `share` of its damage.
  moonblade: { life: 0.9, beat: 0.3, share: 0.3 },
  // Funeral toll: a second stroke `delay` seconds later for `share` of the damage.
  toll: { delay: 0.45, share: 0.6 },
  // Fire seeds: a burst sets off every seed within `radius`.
  seeds: { radius: 130 },
  // Firefly spirits: the swarm is multiplied by `swarms`.
  fireflies: { swarms: 2 },
}

// The duel. When the last boss is due the waves stop and the Widow Duchess
// walks into the same court through the north gate. She walks after the hero
// at `speed`, wounds by touch, and can be hurt at any time except during her
// thorn storm.
export const duelRule = {
  speed: 58,
  // Each attack comes every `every` seconds after `windup` seconds of warning.
  // A volley of `thorns` thorns aimed at the hero, `spread` degrees apart,
  // flying `reach` pixels; each phase after the first adds `quicken` to their speed.
  volley: { every: 3.2, windup: 0.7, thorns: 3, spread: 12, speed: 290, quicken: 55, reach: 640 },
  // Briar patches: one is marked under the hero and, from the second phase,
  // more beside it, `gap` pixels away: as many as the phase. Each erupts after
  // `windup` and then wounds anyone inside for `life` seconds.
  patch: { every: 5.2, windup: 2, radius: 78, life: 6, gap: 150 },
  // The thorn storm: she stops, warns for `windup` seconds, then for `length`
  // seconds turns on the spot and every `beat` seconds looses `thorns` thorns
  // in all directions, the ring turned `twist` degrees each time. While it
  // lasts nothing can hurt her.
  storm: { every: 14, windup: 1.6, length: 4.2, beat: 0.42, thorns: 8, twist: 13, speed: 250, reach: 900 },
  // Four columns of the chapel stop any thorn or arrow that comes within
  // `radius` of them during the duel. A column falls after `hits` of them.
  pillars: [0, 1, 2, 3].map(index => ({
    x: Math.round(court.width / 2 + Math.cos(Math.PI / 8 + (index * Math.PI) / 2) * 172),
    y: Math.round(court.height / 2 + Math.sin(Math.PI / 8 + (index * Math.PI) / 2) * 172),
  })),
  pillar: { radius: 24, hits: 9 },
  // Sprouted gates: one opens every `every` seconds, `max` at most at once,
  // `distance` pixels from the hero and `margin` from the walls. Every `beat`
  // seconds a gate sends out `pack` briarlings; from the second phase every
  // other time a boar comes too, and in the third a stone knight instead.
  // A gate sends nothing while `crowd` foes or more are in the court.
  portal: { every: 11, max: 3, distance: 300, margin: 70, beat: 5, pack: 2, crowd: 45 },
  // A new phase begins at each of these shares of her health; every phase
  // multiplies the time between her attacks by `tempo`.
  phases: [0.66, 0.33],
  tempo: 0.8,
  // The longer the duel, the faster she attacks: every `every` seconds the
  // time between attacks is multiplied by `step`, down to `floor` of itself.
  rage: { every: 25, step: 0.93, floor: 0.6 },
}

// The boar starts pawing within `trigger` pixels, warns for `windup` seconds,
// runs `length` pixels in a straight line and then catches its breath.
export const boarCharge = { trigger: 250, windup: 0.9, speed: 430, length: 360, rest: 1.3, width: 44 }

// The archer aims within `range`, warns for `windup` seconds and then looses
// `arrows` arrows, one per `interval`: a single heavy one as it stands. An
// arrow wounds within `hit` pixels.
export const archerVolley = {
  range: 340, windup: 0.8, arrows: 1, interval: 0.2, reload: 2.4,
  arrowSpeed: 330, arrowReach: 480, hit: 14,
}

// Relics are passive. A marked briarling drops a reliquary; opening it offers
// up to `cards` relics. A hero holds `slots` different relics, and taking one
// again raises its level up to `maxLevel`. `amount` is the gain per level.
export const relicIds = ['boots', 'beads', 'cloak', 'hourglass', 'ring'] as const
export type RelicId = (typeof relicIds)[number]
export const relicRule = { slots: 3, maxLevel: 3, cards: 3 }

export const relics: Record<RelicId, { amount: number }> = {
  // Courier's shoes: share of movement speed added.
  boots: { amount: 0.12 },
  // Amber beads: pixels added to the pickup radius.
  beads: { amount: 40 },
  // Pilgrim's cloak: pips of armor added, each arriving whole.
  cloak: { amount: 1 },
  // Hourglass: share of every spell cooldown removed.
  hourglass: { amount: 0.08 },
  // Gardener's ring: share added to the reach of every spell.
  ring: { amount: 0.1 },
}

// The moth hovers about `keep` pixels from the hero. Every `beat` seconds it
// restores `amount` health to the most wounded foe within `range` of itself.
export const mothHeal = { keep: 200, range: 280, beat: 1, amount: 6 }

// A banished foe sometimes leaves lamp oil that restores one pip of armor.
// Oil left on the ground burns out after `life` seconds; for the last `fading`
// of them it flickers as a warning.
export const oil = { chance: 0.04, life: 30, fading: 5 }

// The wave schedule. From `from`, a group of `count` foes of one kind enters
// together, and again every `every` seconds until `to`. Without `every` and
// `to` the group enters once. Schedules overlap.
export type Wave = { kind: FoeKind; from: number; count: number; to?: number; every?: number }

export const waves: Wave[] = [
  // 0:00–3:00 — briarlings alone.
  { kind: 'briarling', from: 0, to: 180, every: 1.1, count: 1 },
  // From 0:45 a marked briarling walks in now and then, carrying a reliquary.
  { kind: 'marked', from: 45, to: Infinity, every: 80, count: 1 },
  // 3:00–6:00 — thorn boars join.
  { kind: 'briarling', from: 180, to: 360, every: 0.95, count: 1 },
  { kind: 'boar', from: 186, to: 360, every: 12, count: 1 },
  // 6:00–9:00 — court archers join.
  { kind: 'briarling', from: 360, to: 540, every: 0.85, count: 1 },
  { kind: 'archer', from: 366, to: 540, every: 11, count: 1 },
  { kind: 'boar', from: 370, to: 540, every: 18, count: 1 },
  // 9:00–12:00 — stone knights hold the front and healer moths mend them.
  { kind: 'briarling', from: 540, to: 720, every: 0.85, count: 1 },
  { kind: 'knight', from: 546, to: 720, every: 14, count: 1 },
  { kind: 'moth', from: 552, to: 720, every: 26, count: 1 },
  { kind: 'archer', from: 550, to: 720, every: 17, count: 1 },
  // From 12:00 until the Duchess comes — everything at once, briarlings in packs.
  { kind: 'briarling', from: 720, count: 8 },
  { kind: 'briarling', from: 720, to: Infinity, every: 0.7, count: 1 },
  { kind: 'briarling', from: 740, to: Infinity, every: 22, count: 6 },
  { kind: 'knight', from: 726, to: Infinity, every: 12, count: 1 },
  { kind: 'moth', from: 732, to: Infinity, every: 24, count: 1 },
  { kind: 'boar', from: 728, to: Infinity, every: 11, count: 1 },
  { kind: 'archer', from: 724, to: Infinity, every: 9, count: 2 },
]

export const upgradeIds = [
  'range', 'rate', 'damage',
  'bladeReach', 'bladeArc', 'bladeDamage',
  'tollRadius', 'tollKnockback', 'tollDamage',
  'seedsRate', 'seedsRadius', 'seedsDamage',
  'fliesSpin', 'fliesOrbit', 'fliesDamage',
] as const
export type UpgradeId = (typeof upgradeIds)[number]

// One upgrade changes one stat of one spell. `shown` converts the stat to the
// number a card displays, when the raw stat would read poorly.
type Upgrade = {
  spell: SpellId
  stat: keyof Stats
  change: (value: number) => number
  shown?: (value: number) => number
}

export const upgrades: Record<UpgradeId, Upgrade> = {
  range: { spell: 'witchfire', stat: 'range', change: v => v + 30 },
  rate: { spell: 'witchfire', stat: 'cooldown', change: v => v * 0.85, shown: v => 1 / v },
  damage: { spell: 'witchfire', stat: 'damage', change: v => v + 0.4 },
  bladeReach: { spell: 'moonblade', stat: 'range', change: v => v + 20 },
  bladeArc: { spell: 'moonblade', stat: 'arc', change: v => v + 15, shown: v => v * 2 },
  bladeDamage: { spell: 'moonblade', stat: 'damage', change: v => v + 3 },
  tollRadius: { spell: 'toll', stat: 'range', change: v => v + 20 },
  tollKnockback: { spell: 'toll', stat: 'knockback', change: v => v + 25 },
  tollDamage: { spell: 'toll', stat: 'damage', change: v => v + 3 },
  seedsRate: { spell: 'seeds', stat: 'cooldown', change: v => v * 0.8, shown: v => 1 / v },
  seedsRadius: { spell: 'seeds', stat: 'range', change: v => v + 16 },
  seedsDamage: { spell: 'seeds', stat: 'damage', change: v => v + 3 },
  fliesSpin: { spell: 'fireflies', stat: 'spin', change: v => v + 60, shown: v => v / 360 },
  fliesOrbit: { spell: 'fireflies', stat: 'range', change: v => v + 16 },
  fliesDamage: { spell: 'fireflies', stat: 'damage', change: v => v + 2.5 },
}

export function upgraded(stats: Stats, id: UpgradeId): Stats {
  const { stat, change } = upgrades[id]
  return { ...stats, [stat]: change(stats[stat]) }
}

export function shownValue(stats: Stats, id: UpgradeId) {
  const { stat, shown } = upgrades[id]
  return shown ? shown(stats[stat]) : stats[stat]
}
