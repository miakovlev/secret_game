import assert from 'node:assert/strict'
import test from 'node:test'
import { bossIds, bossRule, guardRule, massRule, retinueRule, warderRule, spellIds, archerVolley, blessings, boarCharge, court, difficulties, duelRule, fireflyRule, foes, heroes, heroIds, loadout, mothHeal, relicIds, relicRule,
  relics, seedRule, oil, waves, shownValue, spells, upgraded, upgradeIds, upgrades } from '../src/content.ts'

const witchfire = spells.witchfire
const briarling = foes.briarling
const { view } = court

// Brings the last boss, the Duchess, in on the next step.
function dawn(b) {
  b.bossIndex = bossIds.length - 1
  b.calm = bossRule.every
}
import { Battle, bursts, makeFoe, MAX_ARMOR, PICKUP_RADIUS, xpGoal } from '../src/battle.ts'

function playing(random = () => 0) {
  const battle = new Battle(random)
  battle.phase = 'playing'
  return battle
}

function advance(battle, frames, dx = 0, dy = 0) {
  for (let i = 0; i < frames; i++) battle.step(1 / 60, dx, dy)
}

test('new runs have full armor, an empty arena and independent state', () => {
  const old = playing()
  advance(old, 90, -1, 1)
  const fresh = new Battle()
  assert.equal(fresh.phase, 'ready')
  assert.equal(fresh.stage, 'court')
  assert.equal(fresh.duelClock, 0)
  assert.equal(fresh.armor, MAX_ARMOR)
  assert.equal(fresh.elapsed, 0)
  assert.equal(fresh.kills, 0)
  assert.equal(fresh.immunity, 0)
  assert.deepEqual(fresh.foes, [])
  assert.deepEqual(fresh.embers, [])
  assert.equal(fresh.xp, 0)
  assert.equal(fresh.level, 1)
  assert.notDeepEqual(fresh.player, old.player)
})

test('diagonal and axial movement cover the same distance and turn the warden', () => {
  for (const [dx, dy] of [[0, 1], [-1, 0], [1, 1], [-1, -1]]) {
    const b = playing()
    const start = { ...b.player }
    advance(b, 60, dx, dy)
    assert.ok(Math.abs(Math.hypot(b.player.x - start.x, b.player.y - start.y) - 160) < 1e-8)
    assert.equal(b.facing, Math.atan2(dy, dx))
  }
})

// A warden who can cross the whole court: no kills, so no level-up interrupts
// the walk, and no amount of thorns ends it.
function walker() {
  const b = playing()
  b.spells.witchfire.range = 0
  b.armor = Infinity
  return b
}

test('movement stops at each wall of the court', () => {
  const b = walker()
  advance(b, 600, -1, -1)
  assert.deepEqual(b.player, { x: 22, y: 22 })
  advance(b, 1100, 1, 1)
  assert.deepEqual(b.player, { x: court.width - 22, y: court.height - 22 })
})

test('the camera follows the warden and stops at the walls with the warden in frame', () => {
  const b = walker()
  assert.ok(court.width > view.width && court.height > view.height)
  assert.deepEqual(b.camera(), { x: b.player.x - view.width / 2, y: b.player.y - view.height / 2 })
  advance(b, 30, 1, 1)
  assert.deepEqual(b.camera(), { x: b.player.x - view.width / 2, y: b.player.y - view.height / 2 })
  const corners = { '-1': 0, 1: 1 }
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, 0], [0, -1], [1, 0], [0, 1]]) {
    // Each leg is long; keep the minute from running out mid-walk.
    b.elapsed = 0
    advance(b, 1100, dx, dy)
    const camera = b.camera()
    if (dx) assert.equal(camera.x, corners[dx] * (court.width - view.width))
    if (dy) assert.equal(camera.y, corners[dy] * (court.height - view.height))
    assert.ok(camera.x >= 0 && camera.x + view.width <= court.width)
    assert.ok(camera.y >= 0 && camera.y + view.height <= court.height)
    assert.ok(b.player.x > camera.x && b.player.x < camera.x + view.width)
    assert.ok(b.player.y > camera.y && b.player.y < camera.y + view.height)
  }
})

test('foes never appear inside the visible area, wherever the warden stands', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let run = 0; run < 400; run++) {
    const b = new Battle(random)
    b.phase = 'playing'
    b.player = { x: 22 + random() * (court.width - 44), y: 22 + random() * (court.height - 44) }
    b.step(0, 0, 0)
    const [foe] = b.foes
    const camera = b.camera()
    const inside =
      foe.x > camera.x && foe.x < camera.x + view.width &&
      foe.y > camera.y && foe.y < camera.y + view.height
    assert.ok(!inside, JSON.stringify({ foe, camera }))
    assert.ok(Math.hypot(foe.x - b.player.x, foe.y - b.player.y) >= 150)
  }
})

test('an ember left out of sight waits there and is collected on return', () => {
  const b = walker()
  const ember = { x: b.player.x + 30, y: b.player.y + PICKUP_RADIUS + 20, value: 1 }
  b.embers = [ember]
  advance(b, 300, -1, 0)
  assert.ok(ember.x > b.camera().x + view.width)
  assert.deepEqual(b.embers, [ember])
  advance(b, 300, 1, 0)
  assert.deepEqual(b.embers, [ember])
  advance(b, 20, 0, 1)
  assert.deepEqual(b.embers, [])
  assert.equal(b.xp, 1)
})

for (const [edge, roll, axis, outside] of [
  ['left', 0, 'x', -14], ['right', .25, 'x', view.width + 14],
  ['top', .5, 'y', -14], ['bottom', .75, 'y', view.height + 14],
]) {
  test('foes enter just beyond the ' + edge + ' edge of the view and chase the player', () => {
    const b = playing(() => roll)
    b.step(0, 0, 0)
    const foe = b.foes[0]
    assert.equal(foe[axis], b.camera()[axis] + outside)
    const distance = () => Math.hypot(foe.x - b.player.x, foe.y - b.player.y)
    const before = distance()
    advance(b, 20)
    assert.ok(distance() < before)
  })
}

test('nearby horizontal and vertical entry points move to the opposite side', () => {
  for (const [roll, player, axis, expected] of [
    [0, { x: 22, y: 22 }, 'x', view.width + 14],
    [.5, { x: court.width / 2, y: 22 }, 'y', view.height + 14],
  ]) {
    const b = playing(() => roll)
    b.player = player
    b.step(0, 0, 0)
    assert.equal(b.foes[0][axis], expected)
  }
})

test('late waves spawn more foes over an equal interval', () => {
  const count = start => {
    const b = playing()
    b.elapsed = start
    advance(b, 240)
    return b.kills + b.foes.length
  }
  assert.ok(count(250) > count(10))
})

test('witchfire hits the nearest in-range target once and respects its cooldown', () => {
  const b = playing()
  const foe = offset => makeFoe('briarling', b.player.x + offset, b.player.y, 0, 1)
  const near = foe(35), far = foe(120), outside = foe(160)
  b.spells.witchfire.cooldown = 0.55
  b.foes = [outside, far, near]
  const at = { x: near.x, y: near.y }
  assert.deepEqual(b.step(0, 0, 0), [
    { type: 'shot', from: { ...b.player }, to: at },
    { type: 'kill', at },
  ])
  assert.equal(b.kills, 1)
  assert.deepEqual(b.embers, [{ ...at, value: 1 }])
  advance(b, 32)
  assert.ok(b.foes.includes(far))
  advance(b, 2)
  assert.equal(b.kills, 2)
  advance(b, 45)
  assert.ok(b.foes.includes(outside))
  assert.equal(b.kills, 2)
})

test('overlapping foes share a damage cooldown and can eventually destroy armor', () => {
  const b = playing()
  b.foes = Array.from({ length: 20 }, () => makeFoe('briarling', b.player.x, b.player.y, 0, 1e9))
  advance(b, 1)
  assert.equal(b.armor, MAX_ARMOR - 1)
  advance(b, 70)
  assert.equal(b.armor, MAX_ARMOR - 1)
  advance(b, 8)
  assert.equal(b.armor, MAX_ARMOR - 2)
  advance(b, 300)
  assert.equal(b.armor, 0)
  assert.equal(b.phase, 'lost')
})

test('the dawn bell stops the waves and brings the Duchess into the same court', () => {
  const b = playing()
  learn(b, 'toll')
  b.spells.toll.range = 0
  b.spells.witchfire = upgraded(b.spells.witchfire, 'damage')
  b.spells.witchfire.range = 0
  b.armor = 3
  b.level = 4
  b.kills = 17
  const boar = makeFoe('boar', b.player.x + 700, b.player.y, 0, 50)
  b.foes = [boar]
  b.embers = [{ x: 40, y: 40, value: 1 }]
  b.oils = [{ x: 60, y: 60, life: 9 }]
  b.reliquaries = [{ x: 80, y: 80 }]
  const build = JSON.stringify([b.loadout, b.spells])
  const stood = { ...b.player }
  dawn(b)
  b.calm -= .01
  assert.equal(b.stage, 'court')
  const events = []
  for (let i = 0; i < 2; i++) events.push(...b.step(1 / 60, 0, 0))
  assert.deepEqual(events.filter(event => event.type === 'duel'), [{ type: 'duel' }])
  assert.equal(b.stage, 'duel')
  assert.equal(b.phase, 'playing')
  // Nothing about the hero or the court changes: same place, armor, build and loot on the ground.
  assert.deepEqual(b.player, stood)
  assert.equal(b.armor, 3)
  assert.equal(b.level, 4)
  assert.equal(b.kills, 17)
  assert.equal(JSON.stringify([b.loadout, b.spells]), build)
  assert.deepEqual([b.embers.length, b.oils.length, b.reliquaries.length], [1, 1, 1])
  // Foes already in the court stay; the Duchess enters by the north gate, alone and open to blows.
  assert.deepEqual(b.foes.map(foe => foe.kind).sort(), ['boar', 'duchess'])
  const lady = b.duchess
  assert.equal(lady.x, court.gate.x)
  assert.ok(lady.y < 100)
  assert.equal(b.shielded, false)

  // The wave schedule is over: until her first gate opens nothing new comes in.
  b.armor = Infinity
  const frames = Math.round((duelRule.portal.every - 1) * 60)
  for (let i = 0; i < frames; i++) b.step(1 / 60, 0, 0)
  assert.deepEqual(b.foes.map(foe => foe.kind).sort(), ['boar', 'duchess'])
  // And she has walked toward the hero meanwhile.
  assert.ok(Math.hypot(lady.x - b.player.x, lady.y - b.player.y) < Math.hypot(court.gate.x - stood.x, 70 - stood.y) - 100)
})

for (const phase of ['ready', 'paused', 'choosing', 'won', 'lost']) {
  test('simulation is frozen while ' + phase, () => {
    const b = playing()
    advance(b, 15)
    b.phase = phase
    const before = JSON.stringify(b)
    assert.deepEqual(b.step(1 / 60, 1, 1), [])
    advance(b, 120, 1, 1)
    assert.equal(JSON.stringify(b), before)
  })
}

test('a distant ember stays on the ground and is collected once within reach', () => {
  const b = playing()
  const ember = { x: b.player.x + PICKUP_RADIUS + 60, y: b.player.y, value: 1 }
  b.embers = [ember]
  advance(b, 30)
  assert.deepEqual(b.embers, [ember])
  assert.equal(b.xp, 0)
  const events = []
  for (let i = 0; i < 30; i++) events.push(...b.step(1 / 60, 1, 0))
  assert.deepEqual(events, [{ type: 'pickup', at: { x: ember.x, y: ember.y } }])
  assert.deepEqual(b.embers, [])
  advance(b, 30, -1, 0)
  assert.equal(b.xp, 1)
  assert.equal(b.level, 1)
})

test('experience beyond the goal carries over, even across two levels', () => {
  const b = playing()
  const drop = value => { b.embers.push({ ...b.player, value }) }
  drop(xpGoal(1) + 2)
  assert.deepEqual(b.step(0, 0, 0).map(event => event.type), ['pickup', 'level'])
  assert.equal(b.level, 2)
  assert.equal(b.xp, 2)
  b.choose(0)
  drop(xpGoal(2) + xpGoal(3))
  const levels = b.step(0, 0, 0).filter(event => event.type === 'level')
  assert.deepEqual(levels.map(event => event.level), [3, 4])
  assert.equal(b.xp, 2)
  assert.ok(xpGoal(2) > xpGoal(1))
})

test('a briarling survives witchfire until its health runs out', () => {
  const b = playing()
  assert.ok(briarling.health > witchfire.damage)
  b.step(0, 0, 0)
  const foe = b.foes[0]
  assert.equal(foe.health, briarling.health)
  Object.assign(foe, { x: b.player.x + 60, y: b.player.y, speed: 0 })
  const hits = Math.ceil(briarling.health / witchfire.damage)
  for (let hit = 1; hit <= hits; hit++) {
    b.timers.witchfire = 0
    const types = b.step(0, 0, 0).map(event => event.type)
    assert.deepEqual(types, hit < hits ? ['shot'] : ['shot', 'kill'])
    assert.equal(b.foes.includes(foe), hit < hits)
  }
  assert.equal(b.kills, 1)
  assert.equal(b.embers.length, 1)
})

test('briarlings that enter later in the run are tougher', () => {
  const b = playing()
  b.elapsed = 40
  b.step(0, 0, 0)
  assert.equal(b.foes[0].health, briarling.health + 40 * briarling.healthGrowth)
  assert.ok(briarling.healthGrowth > 0)
})

function levelUp(b, levels = 1) {
  let value = 0
  for (let i = 0; i < levels; i++) value += xpGoal(b.level + i)
  b.embers.push({ ...b.player, value })
  return b.step(1 / 60, 0, 0)
}

function learn(b, spell) {
  b.loadout.push(spell)
  b.spells[spell] = { ...spells[spell] }
}

// A foe that stands still and never dies, placed relative to the warden.
function dummy(b, dx, dy = 0) {
  const foe = makeFoe('briarling', b.player.x + dx, b.player.y + dy, 0, 1e9)
  b.foes.push(foe)
  return foe
}

const hurt = foe => 1e9 - foe.health

test('a level-up freezes foes, the clock and the cooldowns until a card is chosen', () => {
  const b = playing()
  advance(b, 30)
  b.foes.push(makeFoe('briarling', b.player.x + 300, b.player.y, 60, 3))
  b.timers.witchfire = 0.1
  levelUp(b)
  assert.equal(b.phase, 'choosing')
  assert.equal(b.choiceLevel, 2)
  const before = JSON.stringify(b)
  assert.deepEqual(b.step(1 / 60, 1, 0), [])
  advance(b, 120, 1, 1)
  assert.equal(JSON.stringify(b), before)
  b.choose(0)
  assert.equal(b.phase, 'playing')
  assert.deepEqual(b.offer, [])
  advance(b, 1)
  assert.notEqual(JSON.stringify(b), before)
})

test('the first cards offer two different new spells and one upgrade of the known spell', () => {
  const seen = new Set()
  for (const roll of [0, 0.3, 0.5, 0.8, 0.99]) {
    const b = playing(() => roll)
    assert.deepEqual(b.loadout, ['witchfire'])
    levelUp(b)
    assert.equal(b.offer.length, loadout.cards)
    const [first, second, card] = b.offer
    assert.deepEqual([first.kind, second.kind, card.kind], ['learn', 'learn', 'upgrade'])
    assert.equal(loadout.learnCards, 2)
    assert.notEqual(first.spell, second.spell)
    for (const learn of [first, second]) {
      assert.ok(learn.spell !== 'witchfire' && learn.spell in spells)
      seen.add(learn.spell)
    }
    assert.equal(card.spell, 'witchfire')
    assert.equal(card.from, shownValue(witchfire, card.id))
    assert.equal(card.to, shownValue(upgraded(witchfire, card.id), card.id))
  }
  // Different rolls bring every other spell to the table sooner or later.
  assert.deepEqual([...seen].sort(), ['fireflies', 'moonblade', 'seeds', 'toll'])
})

test('one choice applies exactly once and learned spells fill the slots in order', () => {
  const b = playing(() => 0.5)
  b.choose(0)
  assert.deepEqual(b.loadout, ['witchfire'])
  levelUp(b)
  b.choose(7)
  assert.equal(b.phase, 'choosing')
  const learned = b.offer[1].spell
  b.choose(1)
  b.choose(1)
  assert.equal(b.phase, 'playing')
  assert.deepEqual(b.loadout, ['witchfire', learned])
  assert.deepEqual(b.spells[learned], spells[learned])
  assert.notEqual(b.spells[learned], spells[learned])

  // The learned spell is not offered again; its upgrades now are.
  levelUp(b)
  assert.ok(b.offer.every(card => card.kind !== 'learn' || card.spell !== learned))
  const index = b.offer.findIndex(card => card.kind === 'upgrade')
  const card = b.offer[index]
  const before = { ...b.spells[card.spell] }
  b.choose(index)
  assert.deepEqual(b.spells[card.spell], upgraded(before, card.id))
  assert.deepEqual(b.loadout, ['witchfire', learned])
})

test('two levels at once give two sets of cards in a row', () => {
  const b = playing(() => 0.5)
  levelUp(b, 2)
  assert.equal(b.level, 3)
  assert.equal(b.choiceLevel, 2)
  const first = b.offer[0].spell
  b.choose(0)
  assert.equal(b.phase, 'choosing')
  assert.equal(b.choiceLevel, 3)
  assert.equal(b.offer.length, loadout.cards)
  assert.equal(b.offer[0].kind, 'learn')
  const second = b.offer[0].spell
  assert.notEqual(second, first)
  b.choose(0)
  assert.equal(b.phase, 'playing')
  assert.deepEqual(b.loadout, ['witchfire', first, second])
})

test('with every slot taken the cards are distinct upgrades of learned spells', () => {
  const slots = loadout.slots
  loadout.slots = 2
  try {
    for (const roll of [0, 0.5, 0.99]) {
      const b = playing(() => roll)
      learn(b, 'toll')
      levelUp(b)
      assert.equal(b.offer.length, loadout.cards)
      assert.equal(new Set(b.offer.map(card => card.id)).size, loadout.cards)
      for (const card of b.offer) {
        assert.equal(card.kind, 'upgrade')
        assert.ok(b.loadout.includes(card.spell))
        assert.notEqual(card.to, card.from)
      }
    }
  } finally {
    loadout.slots = slots
  }
})

test('every upgrade belongs to a spell and changes the number its card shows', () => {
  for (const id of upgradeIds) {
    const stats = spells[upgrades[id].spell]
    const better = upgraded(stats, id)
    assert.notDeepEqual(better, stats)
    assert.ok(shownValue(better, id) > shownValue(stats, id))
  }
})

test('range, rate and damage upgrades each change the witchfire', () => {
  const shots = (upgrade, distance, frames) => {
    const b = playing()
    if (upgrade) b.spells.witchfire = upgraded(b.spells.witchfire, upgrade)
    const foe = dummy(b, distance)
    let count = 0
    for (let i = 0; i < frames; i++) {
      count += b.step(1 / 60, 0, 0).filter(event => event.type === 'shot').length
      b.foes.length = 1
    }
    return { count, health: hurt(foe) }
  }
  assert.equal(shots(null, witchfire.range + 10, 60).count, 0)
  assert.ok(shots('range', witchfire.range + 10, 60).count > 0)
  assert.ok(shots('rate', 60, 120).count > shots(null, 60, 120).count)
  const plain = shots(null, 60, 120), hot = shots('damage', 60, 120)
  assert.equal(hot.count, plain.count)
  const gain = upgraded(witchfire, 'damage').damage / witchfire.damage
  assert.ok(Math.abs(hot.health / plain.health - gain) < 1e-6)
})

test('the moon blade turns to the nearest foe in reach, and cuts the way last walked when none is near', () => {
  const b = playing()
  b.spells.witchfire.range = 0
  learn(b, 'moonblade')
  b.timers.moonblade = 1
  advance(b, 6, -1, 0)
  advance(b, 6)
  const { range, arc, damage } = spells.moonblade
  const swing = () => {
    b.timers.moonblade = 0
    return b.step(0, 0, 0)[0]
  }
  // Nobody stands within reach: the swing follows the walk to the left.
  const beyond = dummy(b, range + 10)
  assert.deepEqual(swing(), {
    type: 'slash', at: { ...b.player }, facing: Math.PI, range, arc: (arc * Math.PI) / 180,
  })
  assert.equal(hurt(beyond), 0)

  // The warden still faces left, yet the blade turns to the nearest foe, behind them.
  const near = dummy(b, 40)
  const second = dummy(b, range - 10, 20)
  const opposite = dummy(b, -60)
  const beside = dummy(b, 0, -80)
  assert.equal(swing().facing, 0)
  assert.equal(b.facing, Math.PI)
  assert.deepEqual([near, second, opposite, beside, beyond].map(hurt), [damage, damage, 0, 0, 0])

  // A wider swing reaches the foe at the warden's side.
  b.spells.moonblade.arc = 95
  swing()
  assert.equal(hurt(beside), damage)
  assert.equal(hurt(opposite), 0)
})

test('the funeral toll hurts and pushes back every foe inside its radius only', () => {
  const b = playing()
  b.spells.witchfire.range = 0
  learn(b, 'toll')
  const { range, knockback, damage } = spells.toll
  const left = dummy(b, -range + 5)
  const below = dummy(b, 0, 30)
  const under = dummy(b, 0)
  const outside = dummy(b, range + 5)
  const events = b.step(0, 0, 0)
  assert.deepEqual(events, [{ type: 'toll', at: { ...b.player }, radius: range }])
  assert.deepEqual([left, below, under, outside].map(hurt), [damage, damage, damage, 0])
  assert.equal(left.x, b.player.x - range + 5 - knockback)
  assert.equal(below.y, b.player.y + 30 + knockback)
  assert.deepEqual({ x: under.x, y: under.y }, b.player)
  assert.equal(outside.x, b.player.x + range + 5)
})

test('each spell keeps its own cooldown and area spells leave embers too', () => {
  const b = playing()
  learn(b, 'moonblade')
  learn(b, 'toll')
  dummy(b, 60)
  b.foes.push(makeFoe('briarling', b.player.x + 30, b.player.y, 0, 0.1))
  const counts = { shot: 0, slash: 0, toll: 0, kill: 0 }
  const seconds = 4
  for (let i = 0; i < seconds * 60; i++) {
    for (const event of b.step(1 / 60, 0, 0)) counts[event.type]++
    b.foes.length = Math.min(b.foes.length, 2)
  }
  for (const [type, id] of [['shot', 'witchfire'], ['slash', 'moonblade'], ['toll', 'toll']]) {
    const expected = seconds / spells[id].cooldown
    assert.ok(Math.abs(counts[type] - expected) <= 2, type + ' ' + counts[type])
  }
  assert.ok(counts.shot > counts.slash && counts.slash > counts.toll)
  assert.equal(counts.kill, 1)
  assert.equal(b.kills, 1)
  // The ember fell within reach and was collected on the next step.
  assert.equal(b.embers.length + b.xp, 1)
})

// --- Step 2.5: the wave schedule, boars, archers and lamp oil.

function seeded(seed = 11) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Jumps a quiet, unkillable run to just before the given second.
function runAt(second, random = seeded()) {
  const b = new Battle(random)
  b.phase = 'playing'
  b.spells.witchfire.range = 0
  b.armor = Infinity
  b.elapsed = second - 0.05
  b.step(0, 0, 0)
  b.foes = []
  return b
}

test('a wave sends its group once at its start and then on its own beat until it ends', () => {
  const once = { kind: 'briarling', from: 240, count: 8 }
  assert.deepEqual([0, 239.9, 240, 241, 300].map(t => bursts(once, t)), [0, 0, 1, 1, 1])
  const beat = { kind: 'boar', from: 60, to: 90, every: 10, count: 1 }
  assert.deepEqual([59.9, 60, 69.9, 70, 80, 89.9, 90, 200].map(t => bursts(beat, t)), [0, 1, 1, 2, 3, 3, 3, 3])
  const uneven = { kind: 'archer', from: 0, to: 25, every: 10, count: 2 }
  assert.deepEqual([0, 10, 20, 24.9, 25, 30].map(t => bursts(uneven, t)), [1, 2, 3, 3, 3, 3])
})

test('at a wave boundary survivors stay and each new group enters exactly once', () => {
  const packWave = waves.find(wave => !wave.every && wave.count > 1)
  const bell = packWave.from
  const b = runAt(bell)
  const survivor = makeFoe('boar', b.player.x + 900, b.player.y, 0, 1e9)
  b.foes.push(survivor)
  advance(b, 2)
  assert.deepEqual(b.foes, [survivor])
  while (b.foes.length === 1) b.step(1 / 60, 0, 0)
  assert.ok(b.elapsed >= bell && b.elapsed < bell + 0.02)
  const starting = waves.filter(wave => wave.from === bell)
  const expected = starting.reduce((sum, wave) => sum + wave.count, 0)
  assert.ok(starting.some(wave => wave.count > 1))
  assert.equal(b.foes.length, 1 + expected)
  assert.ok(b.foes.includes(survivor))
  // The pack enters side by side along one edge of the view.
  const pack = b.foes.slice(1, 9)
  const spread = axis => Math.max(...pack.map(foe => foe[axis])) - Math.min(...pack.map(foe => foe[axis]))
  assert.ok(Math.min(spread('x'), spread('y')) < 20)
  assert.ok(Math.abs(Math.max(spread('x'), spread('y')) - 7 * 34) < 20)
  advance(b, 12)
  assert.equal(b.foes.length, 1 + expected)
})

test('the waves send in exactly the groups the schedule lists', () => {
  const b = new Battle(seeded())
  b.phase = 'playing'
  b.spells.witchfire.range = 0
  b.armor = Infinity
  const seen = new Set()
  const entered = { briarling: 0, marked: 0, boar: 0, archer: 0, knight: 0, moth: 0 }
  // Twelve minutes and a bit: every stretch of the schedule has begun.
  const until = 760
  while (b.elapsed < until) {
    b.step(1 / 30, 0, 0)
    for (const foe of b.foes) {
      if (seen.has(foe) || !(foe.kind in entered)) continue
      seen.add(foe)
      entered[foe.kind]++
    }
    // Keep the court from filling up: foes that have been counted may go.
    if (b.foes.length > 40) b.foes = []
    b.arrows = []
  }
  assert.equal(b.phase, 'playing')
  assert.equal(b.stage, 'court')
  for (const kind of Object.keys(entered)) {
    const listed = waves
      .filter(wave => wave.kind === kind)
      .reduce((sum, wave) => sum + bursts(wave, b.elapsed) * wave.count, 0)
    assert.equal(entered[kind], listed, kind)
    assert.ok(listed > 0)
  }
  const first = kind => Math.min(...waves.filter(wave => wave.kind === kind).map(wave => wave.from))
  assert.ok(first('briarling') < first('boar') && first('boar') < first('archer'))
  assert.ok(first('archer') < first('knight') && first('knight') <= first('moth'))
  // The last stretch has no end of its own: it lasts until the Duchess comes.
  assert.ok(waves.some(wave => wave.to === Infinity))
  assert.equal(bursts({ kind: 'boar', from: 10, to: Infinity, every: 5, count: 1 }, 1010), 201)
})

test('after a pause the schedule continues from the same second', () => {
  const play = pauseAt => {
    const b = new Battle(seeded(5))
    b.phase = 'playing'
    b.spells.witchfire.range = 0
    b.armor = Infinity
    b.elapsed = waves.find(wave => wave.kind === 'boar').from - 2
    for (let frame = 0; frame < 300; frame++) {
      if (frame === pauseAt) {
        b.phase = 'paused'
        advance(b, 500, 1, 1)
        b.phase = 'playing'
      }
      b.step(1 / 60, 0, 0)
    }
    return JSON.stringify(b)
  }
  const straight = play(-1)
  assert.equal(play(100), straight)
  assert.equal(play(121), straight)
  assert.ok(JSON.parse(straight).foes.some(foe => foe.kind === 'boar'))
})

// A lone foe of the given kind beside a warden who cannot kill it.
function duel(kind, dx, dy = 0) {
  const b = runAt(1)
  b.armor = MAX_ARMOR
  const foe = makeFoe(kind, b.player.x + dx, b.player.y + dy, foes[kind].speed, 1e9)
  b.foes = [foe]
  // Hold the schedule still so nothing else walks in.
  const step = (frames, mx = 0, my = 0) => {
    for (let i = 0; i < frames; i++) {
      b.elapsed = 1
      b.step(1 / 60, mx, my)
      b.foes = [foe]
    }
  }
  return { b, foe, step }
}

test('a boar warns before it charges down the lane it marked', () => {
  const { b, foe, step } = duel('boar', boarCharge.trigger + 60)
  step(30)
  assert.equal(foe.mode, 'chase')
  assert.ok(foe.x < b.player.x + boarCharge.trigger + 60)
  while (foe.mode === 'chase') step(1)
  assert.equal(foe.mode, 'windup')
  assert.ok(b.player.x + boarCharge.trigger - foe.x < 3)
  assert.deepEqual(foe.dir, { x: -1, y: 0 })
  const from = { x: foe.x, y: foe.y }

  // The boar stands still for the whole warning while the warden steps aside.
  const warning = Math.round(boarCharge.windup * 60)
  step(warning - 8, 0, 1)
  assert.equal(foe.mode, 'windup')
  assert.deepEqual({ x: foe.x, y: foe.y }, from)
  assert.ok(b.player.y > from.y + 100)

  // The charge keeps the marked direction instead of following the warden.
  step(12, 0, 1)
  assert.equal(foe.mode, 'charge')
  assert.deepEqual(foe.dir, { x: -1, y: 0 })
  step(Math.round((boarCharge.length / boarCharge.speed) * 60) + 4)
  assert.equal(foe.mode, 'rest')
  assert.equal(foe.y, from.y)
  assert.ok(Math.abs(from.x - foe.x - boarCharge.length) < 20)
  assert.equal(b.armor, MAX_ARMOR)
  const rested = { x: foe.x, y: foe.y }
  step(Math.round(boarCharge.rest * 60) - 10)
  assert.deepEqual({ x: foe.x, y: foe.y }, rested)
  step(30)
  assert.notEqual(foe.mode, 'rest')
})

test('a warden who stays in the lane is run down once', () => {
  const { b, foe, step } = duel('boar', boarCharge.trigger - 10)
  step(Math.round(boarCharge.windup * 60) - 4)
  assert.equal(foe.mode, 'windup')
  assert.equal(b.armor, MAX_ARMOR)
  step(60)
  assert.equal(b.armor, MAX_ARMOR - 1)
})

test('an archer stops at range, warns, then looses a volley along the aimed line', () => {
  const { b, foe, step } = duel('archer', archerVolley.range + 80)
  step(30)
  assert.equal(foe.mode, 'chase')
  while (foe.mode === 'chase') step(1)
  assert.equal(foe.mode, 'aim')
  assert.deepEqual(foe.dir, { x: -1, y: 0 })
  const stand = { x: foe.x, y: foe.y }
  assert.ok(stand.x - b.player.x > archerVolley.range - 10)

  // No arrow flies during the warning; the warden leaves the line meanwhile.
  step(Math.round(archerVolley.windup * 60) - 8, 0, -1)
  assert.equal(foe.mode, 'aim')
  assert.deepEqual(b.arrows, [])
  const seen = []
  const watch = frames => {
    for (let i = 0; i < frames; i++) {
      b.elapsed = 1
      seen.push(...b.step(1 / 60, 0, 0).filter(event => event.type === 'arrow'))
      b.foes = [foe]
    }
  }
  watch(Math.round(archerVolley.interval * archerVolley.arrows * 60) + 12)
  assert.equal(seen.length, archerVolley.arrows)
  for (const arrow of seen) assert.deepEqual(arrow.at, stand)
  for (const arrow of b.arrows) {
    assert.equal(arrow.y, stand.y)
    assert.equal(arrow.vy, 0)
    assert.equal(arrow.vx, -archerVolley.arrowSpeed)
  }
  // The arrows pass the place the warden left and die out at the end of their reach.
  watch(Math.round((archerVolley.arrowReach / archerVolley.arrowSpeed) * 60) + 4)
  assert.deepEqual(b.arrows, [])
  assert.equal(b.armor, MAX_ARMOR)

  // The archer reloads before aiming again, and follows a warden who walks away.
  assert.equal(foe.mode, 'chase')
  watch(30)
  assert.equal(seen.length, archerVolley.arrows)
  watch(Math.round(archerVolley.reload * 60))
  assert.ok(['aim', 'volley'].includes(foe.mode) || seen.length > archerVolley.arrows)
  const { step: away } = { step }
  foe.mode = 'chase'
  foe.timer = 0
  b.player.x -= 300
  const before = foe.x
  away(10)
  assert.ok(foe.x < before)
})

test('a warden who stays on the aimed line is struck by the volley once', () => {
  const { b, foe, step } = duel('archer', archerVolley.range - 20)
  step(Math.round(archerVolley.windup * 60))
  assert.equal(b.armor, MAX_ARMOR)
  assert.deepEqual(b.arrows, [])
  step(150)
  assert.equal(b.armor, MAX_ARMOR - 1)
  assert.equal(foe.shots, 0)
})

test('tougher foes leave richer embers', () => {
  for (const kind of ['boar', 'archer']) {
    const b = playing(() => 0.5)
    b.foes = [makeFoe(kind, b.player.x + 60, b.player.y, 0, 0.1)]
    const events = b.step(0, 0, 0)
    assert.deepEqual(events.map(event => event.type), ['shot', 'kill'])
    assert.equal(b.embers[0].value, foes[kind].ember)
    assert.ok(foes[kind].ember > foes.briarling.ember)
    assert.ok(foes[kind].health > foes.briarling.health)
  }
})

test('lamp oil mends one pip, never past the maximum, and waits while the armor is whole', () => {
  const kill = random => {
    const b = playing(random)
    b.foes = [makeFoe('briarling', b.player.x + 100, b.player.y, 0, 0.1)]
    b.step(0, 0, 0)
    return b
  }
  assert.ok(oil.chance > 0 && oil.chance < 0.2)
  assert.deepEqual(kill(() => 0.9).oils, [])
  const b = kill(() => 0)
  const drop = { x: b.player.x + 100, y: b.player.y, life: oil.life }
  assert.deepEqual(b.oils, [drop])

  // Whole armor: the warden walks over the oil and it stays.
  b.spells.witchfire.range = 0
  b.embers = []
  b.foes = []
  b.player = { ...drop }
  b.step(0, 0, 0)
  assert.deepEqual(b.oils, [drop])
  assert.equal(b.armor, MAX_ARMOR)

  b.armor = MAX_ARMOR - 1
  b.oils.push({ ...drop })
  const events = b.step(0, 0, 0)
  assert.deepEqual(events.filter(event => event.type === 'heal'), [{ type: 'heal', at: { x: drop.x, y: drop.y } }])
  assert.equal(b.armor, MAX_ARMOR)
  assert.equal(b.oils.length, 1)

  b.armor = 1
  b.oils.push({ x: drop.x + PICKUP_RADIUS + 30, y: drop.y, life: oil.life })
  b.foes = []
  b.step(0, 0, 0)
  assert.equal(b.armor, 2)
  assert.equal(b.oils.length, 1)

  // Oil nobody came for burns out after its time.
  assert.ok(oil.fading < oil.life)
  b.step(oil.life - 0.5, 0, 0)
  assert.equal(b.oils.length, 1)
  b.step(0.6, 0, 0)
  assert.deepEqual(b.oils, [])
})

// --- Step 5.6: the duel with the Duchess, fought in the court.

// The hero at the moment the Duchess walks in.
function inDuel(random = () => 0.5) {
  const b = playing(random)
  dawn(b)
  b.step(1 / 60, 0, 0)
  b.immunity = 0
  return { b, lady: b.duchess }
}

// The duel with the hero unkillable and silent, no rage from the clock, and
// every attack but the named one put off for good.
function only(attack, phase = 1) {
  const { b, lady } = inDuel()
  b.spells.witchfire.range = 0
  b.armor = Infinity
  b.duelPhase = phase
  const far = 1e9
  const hold = () => {
    if (attack !== 'volley' && !b.volley.warned) b.volley.timer = far
    if (attack !== 'patch') b.patchIn = far
    if (attack !== 'portal') b.portalIn = far
    if (attack !== 'storm' && b.storm.stage === 'calm') b.storm.timer = far
    b.duelClock = 0
  }
  const run = (frames, dx = 0, dy = 0) => {
    const events = []
    for (let i = 0; i < frames; i++) {
      hold()
      events.push(...b.step(1 / 60, dx, dy))
    }
    return events
  }
  hold()
  return { b, lady, run }
}

test('the duel is fought in the court: the hero walks its whole breadth and the camera follows', () => {
  const { b } = inDuel()
  b.armor = Infinity
  b.spells.witchfire.range = 0
  advance(b, 1100, -1, 1)
  assert.deepEqual(b.player, { x: 22, y: court.height - 22 })
  assert.deepEqual(b.camera(), { x: 0, y: court.height - view.height })
  assert.equal(b.stage, 'duel')
})

test('the Duchess comes alone, can be hurt from the first moment, walks after the hero and wounds by touch', () => {
  const { b, lady } = inDuel()
  // Nothing guards her: no flower, no gate yet, and the waves have stopped.
  assert.deepEqual(b.foes, [lady])
  assert.ok(lady.x === court.gate.x && Math.abs(lady.y - court.gate.y - 70) < 2)
  assert.equal(lady.health, foes.duchess.health)
  assert.equal(b.shielded, false)
  assert.equal(b.boss, lady)
  b.spells.witchfire.range = 4000
  b.timers.witchfire = 0
  const events = b.step(1 / 60, 0, 0)
  assert.ok(events.some(event => event.type === 'shot'))
  assert.equal(lady.health, foes.duchess.health - spells.witchfire.damage)
  // No wave comes while she is here.
  const still = only('nothing')
  still.run(60 * 30)
  assert.deepEqual(still.b.foes, [still.lady])

  // She walks straight at the hero at her own pace.
  const walk = only('nothing')
  walk.b.player = { x: walk.lady.x, y: walk.lady.y + 400 }
  const from = walk.lady.y
  walk.run(60)
  assert.ok(Math.abs(walk.lady.y - from - duelRule.speed) < 0.5)
  assert.ok(Math.abs(walk.lady.x - court.gate.x) < 1e-6)
  // Her touch takes a pip.
  const touch = only('nothing')
  touch.b.armor = MAX_ARMOR
  touch.b.player = { x: touch.lady.x, y: touch.lady.y + foes.duchess.reach + 30 }
  touch.run(20)
  assert.equal(touch.b.armor, MAX_ARMOR)
  touch.run(40)
  assert.equal(touch.b.armor, MAX_ARMOR - 1)
})

test('her volley warns, then three thorns fly along the marked lines, faster in each phase', () => {
  const { volley } = duelRule
  assert.equal(volley.thorns, 3)
  for (const phase of [1, 2, 3]) {
    const { b, lady, run } = only('volley', phase)
    lady.speed = 0
    b.player = { x: lady.x, y: lady.y + 300 }
    b.volley.timer = 0.01
    const warn = run(2)
    assert.deepEqual(warn, [])
    assert.equal(b.volley.warned, true)
    assert.ok(Math.abs(b.volley.facing - Math.PI / 2) < 1e-9)
    assert.deepEqual(b.arrows, [])
    // Nothing flies before the warning has run out.
    run(Math.round(volley.windup * 60) - 4)
    assert.deepEqual(b.arrows, [])
    const loosed = run(6)
    assert.deepEqual(loosed.filter(event => event.type === 'volley').length, 1)
    assert.equal(b.arrows.length, 3)
    const speed = volley.speed + volley.quicken * (phase - 1)
    const aims = b.arrows.map(arrow => {
      assert.ok(Math.abs(Math.hypot(arrow.vx, arrow.vy) - speed) < 1e-6)
      return Math.atan2(arrow.vy, arrow.vx)
    })
    const step = (volley.spread * Math.PI) / 180
    assert.ok(Math.abs(aims[1] - Math.PI / 2) < 1e-9)
    assert.ok(Math.abs(aims[0] - (Math.PI / 2 - step)) < 1e-9 && Math.abs(aims[2] - (Math.PI / 2 + step)) < 1e-9)
    assert.equal(b.volley.warned, false)
  }
  // Standing on the marked line costs a pip; a step aside costs nothing.
  const outcome = aside => {
    const { b, lady, run } = only('volley')
    lady.speed = 0
    b.armor = MAX_ARMOR
    b.player = { x: lady.x, y: lady.y + 260 }
    b.volley.timer = 0.01
    run(Math.round(volley.windup * 60) + 4)
    if (aside) b.player.x += Math.tan((volley.spread * Math.PI) / 360) * 260
    run(90)
    return b.armor
  }
  assert.equal(outcome(false), MAX_ARMOR - 1)
  assert.equal(outcome(true), MAX_ARMOR)
})

test('briar patches are marked for two seconds, erupt and linger, and each phase marks one more', () => {
  const { patch } = duelRule
  assert.equal(patch.windup, 2)
  for (const phase of [1, 2, 3]) {
    const { b, lady, run } = only('patch', phase)
    lady.speed = 0
    b.armor = MAX_ARMOR
    b.player = { x: 1000, y: 700 }
    b.patchIn = 0.01
    assert.deepEqual(run(2), [])
    // Only this one marking is watched.
    b.patchIn = 1e9
    assert.equal(b.patches.length, phase)
    // The first lies under the hero, the others a fixed step away, apart from each other.
    assert.deepEqual([b.patches[0].x, b.patches[0].y], [1000, 700])
    for (const spot of b.patches.slice(1)) {
      assert.ok(Math.abs(Math.hypot(spot.x - 1000, spot.y - 700) - patch.gap) < 1e-6)
    }
    if (phase === 3) assert.ok(Math.hypot(b.patches[1].x - b.patches[2].x, b.patches[1].y - b.patches[2].y) > patch.radius)
    // Marked ground does no harm until it erupts.
    run(Math.round(patch.windup * 60) - 6)
    assert.equal(b.armor, MAX_ARMOR)
    const erupted = run(8).filter(event => event.type === 'erupt')
    assert.equal(erupted.length, phase)
    assert.equal(erupted[0].radius, patch.radius)
    assert.equal(b.armor, MAX_ARMOR - 1)
    // It lingers: the hero who stays is wounded again; one who leaves is not.
    run(90)
    assert.equal(b.armor, MAX_ARMOR - 2)
    b.player = { x: 400, y: 300 }
    b.immunity = 0
    const left = b.armor
    run(60)
    assert.equal(b.armor, left)
    assert.equal(b.patches.length, phase)
    run(Math.round(patch.life * 60))
    assert.deepEqual(b.patches, [])
  }
  // The next marking comes after its interval, and sooner in a later phase.
  const again = phase => {
    const { b, run } = only('patch', phase)
    b.patchIn = 0.01
    run(2)
    return b.patchIn
  }
  assert.ok(Math.abs(again(1) - patch.every) < 0.05)
  assert.ok(Math.abs(again(2) - patch.every * duelRule.tempo) < 0.05)
  // In a corner of the court the extra patches stay inside the walls.
  const corner = only('patch', 3)
  corner.b.player = { x: 22, y: 22 }
  corner.b.patchIn = 0.01
  corner.run(2)
  for (const spot of corner.b.patches) assert.ok(spot.x >= 0 && spot.y >= 0)
  const far = only('patch', 3)
  far.b.player = { x: court.width - 22, y: court.height - 22 }
  far.b.patchIn = 0.01
  far.run(2)
  for (const spot of far.b.patches) assert.ok(spot.x <= court.width && spot.y <= court.height)
})

test('the thorn storm: she stops, warns, then turns and looses rings of thorns, and nothing hurts her meanwhile', () => {
  const { storm } = duelRule
  const { b, lady, run } = only('storm')
  b.player = { x: lady.x, y: lady.y + 400 }
  b.volley = { timer: 0.2, warned: true, facing: 1 }
  b.storm.timer = 0.01
  const begun = run(2)
  assert.deepEqual(begun, [{ type: 'storm', at: { x: lady.x, y: lady.y }, on: true }])
  assert.equal(b.storm.stage, 'warn')
  // A volley already raised is dropped, and she stands still.
  assert.equal(b.volley.warned, false)
  const stood = { x: lady.x, y: lady.y }
  // During the warning she can still be hurt.
  assert.equal(b.shielded, false)
  b.spells.witchfire.range = 4000
  b.timers.witchfire = 0
  const before = lady.health
  run(1)
  assert.ok(lady.health < before)
  b.spells.witchfire.range = 0
  run(Math.round(storm.windup * 60) - 8)
  assert.equal(b.storm.stage, 'warn')
  assert.deepEqual(b.arrows, [])
  run(10)
  assert.equal(b.storm.stage, 'spin')
  assert.equal(b.shielded, true)
  assert.deepEqual([lady.x, lady.y], [stood.x, stood.y])

  // The first ring: evenly round her, all at the storm's speed.
  assert.equal(b.arrows.length, storm.thorns)
  const ring = b.arrows.map(arrow => Math.atan2(arrow.vy, arrow.vx))
  for (const arrow of b.arrows) assert.ok(Math.abs(Math.hypot(arrow.vx, arrow.vy) - storm.speed) < 1e-6)
  const gap = turn => Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
  for (let i = 1; i < ring.length; i++) assert.ok(Math.abs(gap(ring[i] - ring[i - 1]) - (2 * Math.PI) / storm.thorns) < 1e-9)
  // The next ring is turned by the twist.
  b.arrows = []
  let rings = 1
  const second = run(Math.round(storm.beat * 60) + 2)
  assert.equal(second.filter(event => event.type === 'volley').length, 1)
  assert.equal(b.arrows.length, storm.thorns)
  const turned = Math.atan2(b.arrows[0].vy, b.arrows[0].vx)
  assert.ok(Math.abs(gap(turned - ring[0]) - (storm.twist * Math.PI) / 180) < 1e-9)
  rings++

  // No spell aims at her or wounds her while it lasts.
  for (const spell of spellIds) {
    if (spell !== 'witchfire') learn(b, spell)
    Object.assign(b.spells[spell], { range: 600, damage: 50, cooldown: 0.05 })
    b.blessed[spell] = true
  }
  b.player = { x: lady.x + 60, y: lady.y }
  const health = lady.health
  const during = []
  for (let i = 0; i < 60; i++) {
    b.arrows = []
    during.push(...run(1, i % 14 < 7 ? 1 : -1, 0))
    b.player.x = Math.min(Math.max(b.player.x, lady.x + 50), lady.x + 70)
  }
  assert.equal(lady.health, health)
  assert.deepEqual(during.filter(event => ['shot', 'kill', 'burst', 'sting', 'chain', 'bloom'].includes(event.type)), [])
  b.strike(lady, 1e6, [], 'witchfire')
  assert.equal(lady.health, health)
  assert.equal(b.phase, 'playing')
  rings += during.filter(event => event.type === 'volley').length

  // It ends after its length; she walks again and can be hurt again.
  for (const spell of spellIds) b.spells[spell].range = 0
  b.seeds = []
  b.trails = []
  b.echoes = []
  const rest = []
  for (let i = 0; i < storm.length * 60 && b.storm.stage === 'spin'; i++) { b.arrows = []; rest.push(...run(1)) }
  rings += rest.filter(event => event.type === 'volley').length
  assert.deepEqual(rest.filter(event => event.type === 'storm'), [{ type: 'storm', at: stood, on: false }])
  assert.equal(b.storm.stage, 'calm')
  assert.equal(b.shielded, false)
  assert.ok(Math.abs(rings - storm.length / storm.beat) <= 1.5)
  assert.ok(Math.abs(b.storm.timer - storm.every) < 0.05)
  b.player = { x: lady.x, y: lady.y + 400 }
  run(30)
  assert.ok(lady.y > stood.y)
  assert.equal(lady.speed, duelRule.speed)
  b.strike(lady, 10, [], 'witchfire')
  assert.equal(lady.health, health - 10)
})

test('a column of the chapel stops a thorn, crumbles after its share of them, and shelters the hero behind it', () => {
  const { pillar, pillars } = duelRule
  assert.equal(pillars.length, 4)
  for (const spot of pillars) {
    assert.ok(Math.abs(Math.hypot(spot.x - court.width / 2, spot.y - court.height / 2) - 172) < 1)
  }
  const { b, lady, run } = only('nothing')
  assert.deepEqual(b.pillars, pillars.map(spot => ({ ...spot, hits: pillar.hits })))
  const post = b.pillars[0]
  lady.speed = 0
  Object.assign(lady, { x: post.x - 200, y: post.y })
  const fly = (dy = 0) => b.arrows.push({ x: post.x - 60, y: post.y + dy, vx: 300, vy: 0, life: 2 })
  // The hero stands in the shadow of the column.
  b.armor = MAX_ARMOR
  b.player = { x: post.x + 60, y: post.y }
  for (let hit = 1; hit <= pillar.hits; hit++) {
    fly()
    const events = run(20)
    assert.deepEqual(events, [{ type: hit < pillar.hits ? 'block' : 'crumble', at: { x: post.x, y: post.y } }])
    assert.equal(post.hits, pillar.hits - hit)
    assert.deepEqual(b.arrows, [])
    assert.equal(b.armor, MAX_ARMOR)
  }
  // A thorn that passes beside the column is not stopped.
  const other = b.pillars[1]
  b.arrows.push({ x: other.x - 60, y: other.y + pillar.radius + 6, vx: 300, vy: 0, life: 0.4 })
  assert.deepEqual(run(30), [])
  assert.equal(other.hits, pillar.hits)
  // Fallen, it stops nothing: the next thorn reaches the hero.
  fly()
  assert.deepEqual(run(40), [])
  assert.equal(b.armor, MAX_ARMOR - 1)
  assert.equal(post.hits, 0)
  assert.deepEqual(b.pillars.slice(1).map(spot => spot.hits), [pillar.hits, pillar.hits, pillar.hits])
  // A new run has all four standing.
  assert.ok(new Battle().pillars.every(spot => spot.hits === pillar.hits))

  // Before the duel the columns are only scenery: an arrow flies through.
  const court1 = runAt(1)
  court1.schedule.splice(0)
  const stump = court1.pillars[0]
  court1.player = { x: stump.x + 60, y: stump.y }
  court1.armor = MAX_ARMOR
  court1.arrows.push({ x: stump.x - 60, y: stump.y, vx: 300, vy: 0, life: 2 })
  for (let i = 0; i < 40; i++) court1.step(1 / 60, 0, 0)
  assert.equal(stump.hits, pillar.hits)
  assert.equal(court1.armor, MAX_ARMOR - 1)
})

test('sprouted gates open near the hero, three at most, and send foes until they are broken', () => {
  const { portal } = duelRule
  assert.equal(portal.max, 3)
  const { b, lady, run } = only('portal')
  lady.speed = 0
  b.player = { x: 1000, y: 600 }
  const gates = () => b.foes.filter(foe => foe.kind === 'portal')
  b.portalIn = 0.01
  const opened = run(2)
  assert.equal(gates().length, 1)
  const gate = gates()[0]
  assert.deepEqual(opened, [{ type: 'portal', at: { x: gate.x, y: gate.y } }])
  assert.ok(Math.abs(Math.hypot(gate.x - 1000, gate.y - 600) - portal.distance) < 1e-6)
  assert.equal(gate.health, foes.portal.health)
  // It sends nothing at once, then a pack of briarlings on every beat.
  assert.deepEqual(run(Math.round(portal.beat * 60) - 6).filter(event => event.type === 'summon'), [])
  assert.equal(b.foes.length, 2)
  const sent = run(10).filter(event => event.type === 'summon')
  assert.deepEqual(sent, [{ type: 'summon', at: { x: gate.x, y: gate.y } }])
  const pack = b.foes.filter(foe => foe.kind === 'briarling')
  assert.equal(pack.length, portal.pack)
  for (const foe of pack) assert.ok(Math.hypot(foe.x - gate.x, foe.y - gate.y) < 60)
  // The gate itself stays put and its touch is harmless.
  const at = { x: gate.x, y: gate.y }
  b.armor = MAX_ARMOR
  b.foes = [lady, gate]
  b.player = { ...at }
  gate.timer = 1e9
  b.portalIn = 1e9
  for (let i = 0; i < 60; i++) { b.step(1 / 60, 0, 0); b.portalIn = 1e9; b.volley.timer = 1e9; b.patchIn = 1e9; b.storm.timer = 1e9 }
  assert.equal(b.armor, MAX_ARMOR)
  assert.deepEqual([gate.x, gate.y], [at.x, at.y])

  // One more opens after each interval, but never a fourth.
  const many = only('portal')
  many.lady.speed = 0
  many.b.player = { x: 1000, y: 600 }
  const count = () => many.b.foes.filter(foe => foe.kind === 'portal').length
  const seen = []
  for (let i = 0; i < 6; i++) {
    many.b.portalIn = 0.01
    many.run(2)
    for (const foe of many.b.foes) foe.timer = 1e9
    seen.push(count())
    assert.ok(Math.abs(many.b.portalIn - portal.every) < 0.05)
  }
  assert.deepEqual(seen, [1, 2, 3, 3, 3, 3])
  // A broken gate makes room for a new one: it is banished like any foe, and it is not the boss.
  many.b.spells.witchfire.range = 0
  const broken = many.b.foes.find(foe => foe.kind === 'portal')
  const events = []
  many.b.strike(broken, 1e6, events, 'witchfire')
  assert.deepEqual(events.map(event => event.type), ['kill'])
  assert.equal(count(), 2)
  assert.equal(many.b.felled, 0)
  assert.equal(many.b.embers.at(-1).value, foes.portal.ember)
  many.b.portalIn = 0.01
  many.run(2)
  assert.equal(count(), 3)

  // Later phases: a boar with every other pack, then a stone knight instead.
  for (const [phase, extra] of [[1, undefined], [2, 'boar'], [3, 'knight']]) {
    const { b, lady, run } = only('portal', phase)
    lady.speed = 0
    b.portalIn = 0.01
    run(2)
    b.portalIn = 1e9
    const gate = b.foes.find(foe => foe.kind === 'portal')
    const packs = []
    for (let beat = 0; beat < 4; beat++) {
      b.foes = [lady, gate]
      gate.timer = 0.01
      run(3)
      b.portalIn = 1e9
      packs.push(b.foes.filter(foe => foe !== lady && foe !== gate).map(foe => foe.kind).sort().join())
    }
    const plain = Array(portal.pack).fill('briarling').join()
    const rich = [...Array(portal.pack).fill('briarling'), extra].sort().join()
    assert.deepEqual(packs, extra ? [plain, rich, plain, rich] : [plain, plain, plain, plain])
  }

  // Near a wall the gate is kept inside the court.
  for (const corner of [{ x: 22, y: 22 }, { x: court.width - 22, y: court.height - 22 }]) {
    for (const roll of [0.1, 0.35, 0.6, 0.85]) {
      const { b } = inDuel(() => roll)
      b.spells.witchfire.range = 0
      b.armor = Infinity
      b.player = { ...corner }
      b.portalIn = 0.01
      b.step(1 / 60, 0, 0)
      const gate = b.foes.find(foe => foe.kind === 'portal')
      assert.ok(gate.x >= portal.margin && gate.x <= court.width - portal.margin)
      assert.ok(gate.y >= portal.margin && gate.y <= court.height - portal.margin)
    }
  }
  // With the court already full, the gates hold their packs back.
  const full = only('portal')
  full.b.portalIn = 0.01
  full.run(2)
  full.b.portalIn = 1e9
  const waiting = full.b.foes.find(foe => foe.kind === 'portal')
  while (full.b.foes.length < portal.crowd) full.b.foes.push(makeFoe('briarling', 100, 100, 0, 1e9))
  waiting.timer = 0
  full.b.step(1 / 60, 0, 0)
  assert.equal(full.b.foes.length, portal.crowd)
})

test('each third of her health lost begins a faster phase, once, even after one great blow', () => {
  const wound = blows => {
    const { b, lady } = inDuel()
    b.armor = Infinity
    b.spells.witchfire.range = 4000
    b.spells.witchfire.cooldown = 0.1
    const phases = []
    for (const damage of blows) {
      b.spells.witchfire.damage = damage
      b.timers.witchfire = 0
      phases.push(b.step(1 / 60, 0, 0).filter(event => event.type === 'phase').map(event => event.phase))
    }
    return { b, lady, phases }
  }
  const full = foes.duchess.health
  assert.deepEqual(duelRule.phases, [0.66, 0.33])
  const slow = wound([full * 0.2, full * 0.2, full * 0.2, full * 0.2, full * 0.1])
  assert.deepEqual(slow.phases, [[], [2], [], [3], []])
  assert.equal(slow.b.duelPhase, 3)
  assert.equal(slow.b.phase, 'playing')
  // One blow across both lines begins both phases at once and no more later.
  const leap = wound([full * 0.1, full * 0.7, full * 0.05])
  assert.deepEqual(leap.phases, [[], [2, 3], []])
  // A blow that fells her outright wins without any phase.
  const felled = wound([full * 0.2, full])
  assert.deepEqual(felled.phases, [[], []])
  assert.equal(felled.b.phase, 'won')
  assert.equal(felled.b.duelPhase, 1)
  assert.equal(new Battle().duelPhase, 1)

  // In a later phase the same attack comes round sooner.
  const beat = phase => {
    const { b, run } = only('volley', phase)
    b.volley.timer = 0.01
    run(Math.round(duelRule.volley.windup * 60) + 6)
    return b.volley.timer
  }
  assert.ok(Math.abs(beat(2) / beat(1) - duelRule.tempo) < 0.05)
  assert.ok(beat(3) < beat(2))
})

test('the longer the duel lasts the faster she attacks, down to a floor', () => {
  const { rage, tempo } = duelRule
  const { b } = inDuel()
  assert.equal(b.tempo, 1)
  assert.ok(b.duelClock > 0 && b.duelClock < 0.1)
  // The clock of the duel runs only while the duel is played.
  const before = b.duelClock
  b.armor = Infinity
  b.spells.witchfire.range = 0
  advance(b, 60)
  assert.ok(Math.abs(b.duelClock - before - 1) < 1e-6)
  b.duelClock = rage.every - 0.01
  assert.equal(b.tempo, 1)
  b.duelClock = rage.every
  assert.ok(Math.abs(b.tempo - rage.step) < 1e-9)
  b.duelClock = 3 * rage.every + 1
  assert.ok(Math.abs(b.tempo - rage.step ** 3) < 1e-9)
  b.duelClock = 1e6
  assert.equal(b.tempo, rage.floor)
  // The rage and the phase multiply.
  b.duelPhase = 3
  assert.ok(Math.abs(b.tempo - rage.floor * tempo ** 2) < 1e-9)
  b.duelClock = 0
  assert.ok(Math.abs(b.tempo - tempo ** 2) < 1e-9)
  assert.equal(new Battle().duelClock, 0)
  // Before the duel the clock stands.
  const court1 = runAt(30)
  advance(court1, 60)
  assert.equal(court1.duelClock, 0)
})

test('the run is won when the Duchess falls, and can be lost in the duel', () => {
  const { b, lady } = inDuel()
  b.spells.witchfire.range = 4000
  lady.health = 0.1
  b.timers.witchfire = 0
  const events = b.step(1 / 60, 0, 0)
  assert.deepEqual(events.map(event => event.type), ['shot', 'kill', 'felled'])
  assert.equal(b.phase, 'won')
  assert.equal(b.stage, 'duel')

  const fallen = only('volley')
  fallen.lady.speed = 0
  fallen.b.armor = 1
  fallen.b.player = { x: fallen.lady.x, y: fallen.lady.y + 200 }
  fallen.b.volley.timer = 0.05
  fallen.run(Math.round(duelRule.volley.windup * 60) + 60)
  assert.equal(fallen.b.phase, 'lost')
  assert.equal(fallen.b.stage, 'duel')
  assert.equal(fallen.b.armor, 0)
})

// --- Step 3.1: heroes, fire seeds and firefly spirits.

function hero(id, random = () => 0.5) {
  const b = new Battle(random, id)
  b.phase = 'playing'
  return b
}

test('each hero starts with their own spell and a new run forgets the last hero', () => {
  assert.deepEqual(heroIds, ['warden', 'duelist', 'ringer'])
  assert.equal(new Battle().hero, 'warden')
  for (const id of heroIds) {
    const b = hero(id)
    assert.equal(b.hero, id)
    assert.deepEqual(b.loadout, [heroes[id].spell])
    assert.deepEqual(b.spells, { [heroes[id].spell]: spells[heroes[id].spell] })
    assert.equal(b.sparks, 0)
    // The starting spell is never offered as a new one.
    levelUp(b)
    assert.ok(b.offer.every(card => card.kind !== 'learn' || card.spell !== heroes[id].spell))
  }
  assert.deepEqual(heroIds.map(id => heroes[id].spell), ['witchfire', 'moonblade', 'toll'])
})

test('the duelist moves faster than the others', () => {
  const walked = id => {
    const b = hero(id)
    const start = b.player.x
    advance(b, 60, 1, 0)
    return b.player.x - start
  }
  assert.ok(Math.abs(walked('warden') - heroes.warden.speed) < 1e-8)
  assert.ok(Math.abs(walked('duelist') - heroes.duelist.speed) < 1e-8)
  assert.ok(walked('duelist') > walked('warden'))
  assert.equal(walked('ringer'), walked('warden'))
})

test('the bellringer pushes foes farther with the same toll', () => {
  const pushed = id => {
    const b = hero(id)
    if (id !== 'ringer') learn(b, 'toll')
    for (const spell of b.loadout) if (spell !== 'toll') b.spells[spell].range = 0
    const foe = dummy(b, 40)
    b.step(0, 0, 0)
    return foe.x - b.player.x - 40
  }
  assert.equal(pushed('warden'), spells.toll.knockback)
  assert.equal(pushed('duelist'), spells.toll.knockback)
  assert.equal(pushed('ringer'), spells.toll.knockback * heroes.ringer.knockback)
  assert.ok(heroes.ringer.knockback > 1)
})

test('every third spark of the warden leaps to the nearest neighbour in reach', () => {
  const volley = (id, neighbour) => {
    const b = hero(id)
    if (id !== 'warden') {
      learn(b, 'witchfire')
      b.spells[heroes[id].spell].range = 0
    }
    const target = dummy(b, 50)
    const near = dummy(b, 50 + neighbour)
    const far = dummy(b, 50, heroes.warden.chainRange + 30)
    const events = []
    for (let spark = 0; spark < 6; spark++) {
      b.timers.witchfire = 0
      events.push(b.step(0, 0, 0).map(event => event.type).filter(type => type === 'shot' || type === 'chain'))
    }
    return { events, hits: [target, near, far].map(hurt), b, target, near }
  }
  const { events, hits, b, target, near } = volley('warden', 60)
  assert.deepEqual(events, [['shot'], ['shot'], ['shot', 'chain'], ['shot'], ['shot'], ['shot', 'chain']])
  assert.deepEqual(hits, [6 * witchfire.damage, 2 * witchfire.damage, 0])
  b.timers.witchfire = 0
  b.sparks = 2
  const leap = b.step(0, 0, 0).find(event => event.type === 'chain')
  assert.deepEqual(leap, { type: 'chain', from: { x: target.x, y: target.y }, to: { x: near.x, y: near.y } })

  // Nobody close enough: the spark just lands.
  assert.deepEqual(volley('warden', heroes.warden.chainRange + 10).hits, [6 * witchfire.damage, 0, 0])
  // The gift belongs to the warden, not to the spell.
  for (const other of ['duelist', 'ringer']) {
    const plain = volley(other, 60)
    assert.ok(plain.events.every(types => types.join() === 'shot'))
    assert.deepEqual(plain.hits, [6 * witchfire.damage, 0, 0])
  }
})

test('fire seeds fall behind a moving hero and burst under the first foe to reach one', () => {
  const b = hero('warden')
  b.spells.witchfire.range = 0
  learn(b, 'seeds')
  const { cooldown, damage, range } = spells.seeds

  // Standing still sows nothing. Briarlings of the first wave are waved away.
  for (let i = 0; i < 90; i++) {
    b.step(1 / 60, 0, 0)
    b.foes = []
  }
  assert.deepEqual(b.seeds, [])
  const sown = []
  const start = { ...b.player }
  for (let i = 0; i < 120; i++) {
    sown.push(...b.step(1 / 60, 1, 0).filter(event => event.type === 'sow'))
    b.foes = []
  }
  assert.ok(Math.abs(sown.length - 2 / cooldown) <= 1)
  assert.equal(b.seeds.length, sown.length)
  // The first seed lies where the hero set off; the others trail along the path.
  assert.ok(Math.abs(b.seeds[0].x - start.x) < 4)
  assert.equal(b.seeds[0].y, start.y)
  assert.ok(b.seeds.at(-1).x > b.seeds[0].x + 100)

  // A foe well away from every seed sets nothing off.
  const seed = b.seeds[0]
  const count = b.seeds.length
  const bystander = dummy(b, 0, 200)
  advance(b, 2)
  assert.equal(b.seeds.length, count)
  assert.equal(hurt(bystander), 0)

  // One foe touches the seed; everything inside the blast burns, the rest does not.
  const walker = makeFoe('briarling', seed.x - seedRule.trigger + 4, seed.y, 0, 1e9)
  const inside = makeFoe('briarling', seed.x, seed.y - range + 6, 0, 1e9)
  const outside = makeFoe('briarling', seed.x - range - 12, seed.y, 0, 1e9)
  b.foes.push(walker, inside, outside)
  const events = b.step(1 / 60, 0, 0)
  assert.deepEqual(events, [{ type: 'burst', at: { x: seed.x, y: seed.y }, radius: range }])
  assert.deepEqual([walker, inside, outside].map(hurt), [damage, damage, 0])
  assert.equal(b.seeds.length, count - 1)
  assert.ok(!b.seeds.includes(seed))

  // A seed nobody reaches withers after a while.
  for (let i = 0; i < Math.round(seedRule.life * 60); i++) {
    b.step(1 / 60, 0, 0)
    b.foes = []
  }
  assert.deepEqual(b.seeds, [])
})

test('a seed burst can fell a foe and leave its ember', () => {
  const b = hero('warden')
  b.spells.witchfire.range = 0
  learn(b, 'seeds')
  b.seeds = [{ x: b.player.x + 300, y: b.player.y, life: 5 }]
  b.foes = [makeFoe('boar', b.player.x + 300, b.player.y, 0, 1)]
  const types = b.step(1 / 60, 0, 0).map(event => event.type)
  assert.deepEqual(types, ['burst', 'kill'])
  assert.deepEqual(b.embers, [{ x: b.player.x + 300, y: b.player.y, value: foes.boar.ember }])
})

test('firefly spirits circle the hero and sting a foe they cross, then leave it be for a while', () => {
  const b = hero('warden')
  b.spells.witchfire.range = 0
  learn(b, 'fireflies')
  const { cooldown, damage, range, spin } = spells.fireflies
  const onRing = dummy(b, range)
  const inside = dummy(b, range - fireflyRule.hit - 20)
  const outside = dummy(b, range + fireflyRule.hit + 20)
  const stings = []
  // The first spirit starts on the ring where the foe stands.
  stings.push(...b.step(1 / 60, 0, 0).filter(event => event.type === 'sting'))
  assert.deepEqual(stings, [{ type: 'sting', at: { x: onRing.x, y: onRing.y } }])
  assert.equal(hurt(onRing), damage)
  // Still overlapping on the next frames, but the same foe is not stung twice.
  advance(b, 3)
  assert.equal(hurt(onRing), damage)

  // Over whole turns the swarm draws in towards the hero and flies out
  // again: it stings the foe that came up close as well as the one on the
  // ring, each more than once, and never one beyond the ring.
  const turns = 3
  const frames = Math.round((turns * 360) / spin * 60)
  let nearest = Infinity
  for (let i = 0; i < frames; i++) {
    b.step(1 / 60, 0, 0)
    assert.ok(b.flyReach <= range + 1e-9)
    nearest = Math.min(nearest, b.flyReach)
  }
  assert.ok(Math.abs(nearest - range * (1 - fireflyRule.dip)) < 2, String(nearest))
  assert.ok(nearest < range - fireflyRule.hit)
  assert.ok(hurt(onRing) >= 3 * damage, String(hurt(onRing) / damage))
  assert.ok(hurt(inside) >= 3 * damage, String(hurt(inside) / damage))
  assert.ok((360 / spin / fireflyRule.count) > cooldown)
  assert.equal(hurt(outside), 0)
  assert.ok(Math.abs(b.flyTurn - ((frames + 4) / 60) * (spin * Math.PI) / 180) < 1e-6)
})

test('the ring follows the hero and a faster ring stings more often', () => {
  const stung = upgrade => {
    const b = hero('warden')
    b.spells.witchfire.range = 0
    learn(b, 'fireflies')
    if (upgrade) b.spells.fireflies = upgraded(b.spells.fireflies, upgrade)
    b.armor = Infinity
    const foe = makeFoe('briarling', b.player.x + 200 + b.spells.fireflies.range, b.player.y, 0, 1e9)
    b.foes = [foe]
    // Walk so that the foe ends up on the ring, then wait. Well short of it nothing stings.
    advance(b, 45, 1, 0)
    assert.equal(hurt(foe), 0)
    advance(b, 30, 1, 0)
    for (let i = 0; i < 360; i++) {
      b.step(1 / 60, 0, 0)
      b.foes = [foe]
    }
    return hurt(foe)
  }
  const base = stung(null)
  assert.ok(base > 0)
  assert.ok(stung('fliesSpin') > base)
  assert.ok(stung('fliesDamage') > base)
})

test('seeds and fireflies cannot hurt the Duchess in her storm, and seeds already sown stay for the duel', () => {
  const b = hero('duelist')
  learn(b, 'seeds')
  b.seeds = [{ x: 100, y: 100, life: 9 }]
  dawn(b)
  b.step(1 / 60, 0, 0)
  assert.equal(b.stage, 'duel')
  assert.equal(b.seeds.length, 1)
  assert.deepEqual(b.loadout, ['moonblade', 'seeds'])
  assert.equal(b.hero, 'duelist')

  learn(b, 'fireflies')
  b.spells.moonblade.range = 0
  const lady = b.duchess
  b.armor = Infinity
  const stood = { x: lady.x, y: lady.y }
  for (let i = 0; i < 240; i++) {
    // Hold her in her storm and the hero in place so the ring keeps crossing her.
    Object.assign(lady, stood)
    b.storm = { stage: 'spin', timer: 1e9, beat: 1e9, turn: 0 }
    b.portalIn = 1e9
    b.player = { x: stood.x - spells.fireflies.range, y: stood.y }
    b.seeds = [{ x: stood.x, y: stood.y, life: 9 }]
    b.step(1 / 60, 0, 0)
    b.arrows = []
    b.patches = []
  }
  assert.equal(lady.health, foes.duchess.health)
  assert.equal(b.seeds.length, 1)
  // Out of the storm the same ring and seed wound her.
  b.storm = { stage: 'calm', timer: 1e9, beat: 0, turn: 0 }
  for (let i = 0; i < 60; i++) {
    Object.assign(lady, stood)
    b.portalIn = 1e9
    b.volley.timer = 1e9
    b.player = { x: stood.x - spells.fireflies.range, y: stood.y }
    b.step(1 / 60, 0, 0)
    b.patches = []
  }
  assert.ok(lady.health < foes.duchess.health)
})

// --- Step 3.2: the marked briarling, reliquaries and relics.

// A quiet run with a reliquary lying at the hero's feet.
function atChest(random = () => 0.5, held = {}) {
  const b = playing(random)
  b.spells.witchfire.range = 0
  Object.assign(b.relics, held)
  b.reliquaries = [{ ...b.player }]
  const events = b.step(1 / 60, 0, 0)
  return { b, events }
}

test('a marked briarling walks in on schedule, is tougher, and drops one reliquary when it falls', () => {
  const wave = waves.find(entry => entry.kind === 'marked')
  assert.ok(wave && wave.every && wave.from > 0)
  assert.ok(foes.marked.health > 5 * foes.briarling.health)
  const b = runAt(wave.from)
  advance(b, 6)
  const marked = b.foes.filter(foe => foe.kind === 'marked')
  assert.equal(marked.length, 1)
  assert.ok(marked[0].health >= foes.marked.health)

  const fight = playing(() => 0.5)
  const elite = makeFoe('marked', fight.player.x + 100, fight.player.y, 0, 0.1)
  const plain = makeFoe('briarling', fight.player.x + 120, fight.player.y, 0, 0.1)
  fight.foes = [elite, plain]
  const first = fight.step(0, 0, 0)
  assert.deepEqual(first.map(event => event.type), ['shot', 'kill', 'chest'])
  assert.deepEqual(first[2], { type: 'chest', at: { x: elite.x, y: elite.y } })
  assert.deepEqual(fight.reliquaries, [{ x: elite.x, y: elite.y }])
  assert.equal(fight.embers[0].value, foes.marked.ember)
  fight.timers.witchfire = 0
  assert.deepEqual(fight.step(0, 0, 0).map(event => event.type), ['shot', 'kill'])
  assert.equal(fight.reliquaries.length, 1)
})

test('a reliquary waits to be reached, opens once and offers distinct new relics', () => {
  const b = playing(() => 0.5)
  b.spells.witchfire.range = 0
  const chest = { x: b.player.x + PICKUP_RADIUS + 70, y: b.player.y }
  b.reliquaries = [chest]
  advance(b, 20)
  assert.deepEqual(b.reliquaries, [chest])
  assert.equal(b.phase, 'playing')
  const events = []
  for (let i = 0; i < 40 && b.phase === 'playing'; i++) events.push(...b.step(1 / 60, 1, 0))
  assert.deepEqual(events, [{ type: 'open', at: chest }])
  assert.equal(b.phase, 'choosing')
  assert.ok(b.openingChest)
  assert.deepEqual(b.reliquaries, [])
  assert.equal(b.chests, 1)
  assert.equal(b.offer.length, relicRule.cards)
  assert.equal(new Set(b.offer.map(card => card.relic)).size, relicRule.cards)
  for (const card of b.offer) {
    assert.equal(card.kind, 'relic')
    assert.ok(relicIds.includes(card.relic))
    assert.equal(card.level, 1)
  }

  // Frozen until a relic is taken; one choice takes exactly one.
  const before = JSON.stringify(b)
  advance(b, 60, 1, 1)
  assert.equal(JSON.stringify(b), before)
  const taken = b.offer[1].relic
  b.choose(1)
  b.choose(1)
  assert.equal(b.phase, 'playing')
  assert.deepEqual(b.relics, { [taken]: 1 })
  assert.equal(b.chests, 0)
  assert.ok(!b.openingChest)
  assert.deepEqual(b.offer, [])
  // The run goes on without another reliquary appearing from nowhere.
  advance(b, 30)
  assert.equal(b.phase, 'playing')
})

test('taking a relic again raises its level up to the maximum', () => {
  let level = 0
  while (level < relicRule.maxLevel) {
    const { b } = atChest(() => 0, level ? { boots: level } : {})
    const card = b.offer.find(entry => entry.relic === 'boots')
    assert.deepEqual(card, { kind: 'relic', relic: 'boots', level: level + 1 })
    b.choose(b.offer.indexOf(card))
    level = b.rank('boots')
  }
  assert.equal(level, relicRule.maxLevel)
  const { b } = atChest(() => 0, { boots: relicRule.maxLevel })
  assert.ok(b.offer.length > 0)
  assert.ok(b.offer.every(card => card.relic !== 'boots'))
})

test('with every relic slot taken only held relics that can still grow are offered', () => {
  for (const roll of [0, 0.5, 0.99]) {
    const { b } = atChest(() => roll, { boots: 1, cloak: relicRule.maxLevel, ring: 2 })
    assert.equal(Object.keys(b.relics).length, relicRule.slots)
    assert.deepEqual(b.offer.map(card => card.relic).sort(), ['boots', 'ring'])
    assert.deepEqual(b.offer.find(card => card.relic === 'ring'), { kind: 'relic', relic: 'ring', level: 3 })
    b.choose(0)
    assert.equal(Object.keys(b.relics).length, relicRule.slots)
    assert.equal(b.phase, 'playing')
  }
})

test('a reliquary with nothing left to give mends a pip instead of stopping the run', () => {
  const full = { boots: relicRule.maxLevel, cloak: relicRule.maxLevel, ring: relicRule.maxLevel }
  const b = playing(() => 0.5)
  b.spells.witchfire.range = 0
  Object.assign(b.relics, full)
  b.armor = 2
  b.reliquaries = [{ ...b.player }, { ...b.player }]
  const events = b.step(1 / 60, 0, 0)
  assert.deepEqual(events.map(event => event.type), ['open', 'open'])
  assert.equal(b.phase, 'playing')
  assert.equal(b.armor, 4)
  assert.equal(b.chests, 0)
  assert.deepEqual(b.relics, full)
  // Never past the maximum.
  b.armor = b.maxArmor
  b.reliquaries = [{ ...b.player }]
  b.step(1 / 60, 0, 0)
  assert.equal(b.armor, b.maxArmor)
})

test('a reliquary and a level-up in the same step give two sets of cards, the relics first', () => {
  const b = playing(() => 0.5)
  b.spells.witchfire.range = 0
  b.reliquaries = [{ ...b.player }]
  b.embers = [{ ...b.player, value: xpGoal(1) }]
  b.step(1 / 60, 0, 0)
  assert.equal(b.phase, 'choosing')
  assert.ok(b.openingChest)
  assert.ok(b.offer.every(card => card.kind === 'relic'))
  b.choose(0)
  assert.equal(b.phase, 'choosing')
  assert.ok(!b.openingChest)
  assert.equal(b.choiceLevel, 2)
  assert.ok(b.offer.every(card => card.kind !== 'relic'))
  b.choose(0)
  assert.equal(b.phase, 'playing')
  assert.equal(Object.keys(b.relics).length, 1)
})

test('courier shoes quicken the hero and amber beads widen the reach', () => {
  const walked = level => {
    const b = playing()
    if (level) b.relics.boots = level
    const start = b.player.x
    advance(b, 60, 1, 0)
    return b.player.x - start
  }
  assert.ok(Math.abs(walked(0) - heroes.warden.speed) < 1e-8)
  assert.ok(Math.abs(walked(1) - heroes.warden.speed * (1 + relics.boots.amount)) < 1e-8)
  assert.ok(Math.abs(walked(3) - heroes.warden.speed * (1 + 3 * relics.boots.amount)) < 1e-8)

  const gathered = level => {
    const b = playing()
    b.spells.witchfire.range = 0
    if (level) b.relics.beads = level
    b.embers = [{ x: b.player.x + PICKUP_RADIUS + 30, y: b.player.y, value: 1 }]
    b.reliquaries = [{ x: b.player.x, y: b.player.y + PICKUP_RADIUS + 30 }]
    b.step(1 / 60, 0, 0)
    return [b.xp, b.chests]
  }
  assert.ok(relics.beads.amount > 30)
  assert.deepEqual(gathered(0), [0, 0])
  assert.deepEqual(gathered(1), [1, 1])
})

test('the pilgrim cloak adds a whole pip that oil can refill', () => {
  const { b } = atChest(() => 0, { cloak: 1 })
  assert.equal(b.maxArmor, MAX_ARMOR + 1)
  b.armor = 3
  const card = b.offer.find(entry => entry.relic === 'cloak')
  b.choose(b.offer.indexOf(card))
  assert.equal(b.maxArmor, MAX_ARMOR + 2)
  assert.equal(b.armor, 4)
  b.oils = Array.from({ length: 6 }, () => ({ ...b.player, life: 9 }))
  b.step(1 / 60, 0, 0)
  assert.equal(b.armor, MAX_ARMOR + 2)
  assert.equal(b.oils.length, 3)
  assert.equal(new Battle().maxArmor, MAX_ARMOR)
})

test('the hourglass shortens every cooldown and the gardener ring lengthens every reach', () => {
  const b = playing()
  for (const spell of ['moonblade', 'toll', 'seeds', 'fireflies']) learn(b, spell)
  for (const id of b.loadout) assert.deepEqual(b.stats(id), spells[id])
  b.relics.hourglass = 2
  b.relics.ring = 3
  for (const id of b.loadout) {
    const tuned = b.stats(id)
    assert.ok(Math.abs(tuned.cooldown - spells[id].cooldown * (1 - 2 * relics.hourglass.amount)) < 1e-9)
    assert.ok(Math.abs(tuned.range - spells[id].range * (1 + 3 * relics.ring.amount)) < 1e-9)
    assert.equal(tuned.damage, spells[id].damage)
    // The spell itself is untouched, so cards keep showing its own numbers.
    assert.deepEqual(b.spells[id], spells[id])
  }

  const fight = held => {
    const battle = playing()
    Object.assign(battle.relics, held)
    const foe = dummy(battle, witchfire.range + 10)
    let shots = 0
    for (let i = 0; i < 120; i++) {
      shots += battle.step(1 / 60, 0, 0).filter(event => event.type === 'shot').length
      battle.foes = [foe]
    }
    return shots
  }
  assert.equal(fight({}), 0)
  const reach = fight({ ring: 1 })
  assert.ok(reach > 0)
  assert.ok(fight({ ring: 1, hourglass: 2 }) > reach)
})

test('relics and an unopened reliquary are still there when the Duchess comes; a new run has none', () => {
  const b = playing()
  b.relics = { boots: 2, cloak: 1 }
  b.armor = 6
  b.reliquaries = [{ x: 50, y: 50 }]
  dawn(b)
  b.step(1 / 60, 0, 0)
  assert.equal(b.stage, 'duel')
  assert.deepEqual(b.relics, { boots: 2, cloak: 1 })
  assert.equal(b.armor, 6)
  assert.deepEqual(b.reliquaries, [{ x: 50, y: 50 }])
  const fresh = new Battle()
  assert.deepEqual(fresh.relics, {})
  assert.deepEqual(fresh.reliquaries, [])
  assert.equal(fresh.chests, 0)
})

// --- Step 3.3: stone knights, healer moths and the nine-minute schedule.

test('a stone knight is slow, very tough and worth a rich ember', () => {
  assert.ok(foes.knight.health > 2 * foes.marked.health)
  assert.ok(foes.knight.speed < foes.briarling.speed)
  assert.ok(foes.knight.ember > foes.boar.ember)
  const { b, foe, step } = duel('knight', 300)
  step(60)
  assert.ok(Math.abs(300 - (foe.x - b.player.x) - foes.knight.speed) < 1e-6)
  assert.equal(foe.full, 1e9)
})

// A quiet court with one healer moth and the given wounded foes around it.
function ward(patients) {
  const b = runAt(1)
  const moth = makeFoe('moth', b.player.x + mothHeal.keep - 20, b.player.y, 0, 12)
  const others = patients.map(([kind, dx, lost, full = 100]) => {
    const foe = makeFoe(kind, moth.x + dx, moth.y, 0, full)
    foe.health = full - lost
    return foe
  })
  b.foes = [moth, ...others]
  const beat = () => {
    const events = []
    for (let i = 0; i < Math.round(mothHeal.beat * 60); i++) {
      b.elapsed = 1
      events.push(...b.step(1 / 60, 0, 0).filter(event => event.type === 'mend'))
      b.foes = b.foes.filter(foe => foe === moth || others.includes(foe))
    }
    return events
  }
  return { b, moth, others, beat }
}

test('a healer moth mends the most wounded foe within its reach, one beat at a time', () => {
  const { b, moth, others, beat } = ward([
    ['knight', 100, 10], ['knight', -120, 40], ['boar', mothHeal.range + 40, 90], ['briarling', 60, 0, 5],
  ])
  const [scratched, hurt, far, whole] = others
  const first = beat()
  assert.deepEqual(first, [{ type: 'mend', from: { x: moth.x, y: moth.y }, to: { x: hurt.x, y: hurt.y } }])
  assert.equal(hurt.health, 60 + mothHeal.amount)
  assert.deepEqual([scratched.health, far.health, whole.health], [90, 10, 5])

  // It keeps to whoever is worst off, and never mends beyond the health a foe came in with.
  for (let i = 0; i < 12; i++) beat()
  assert.equal(hurt.health, 100)
  assert.equal(scratched.health, 100)
  assert.equal(far.health, 10)
  assert.deepEqual(beat(), [])
  assert.equal(b.armor, Infinity)
})

test('a moth does not mend itself or other moths, and the mending stops when it falls', () => {
  const { b, moth, others, beat } = ward([['moth', 80, 6, 12], ['knight', 90, 50]])
  const [sister, knight] = others
  sister.timer = 1e9
  moth.health = 4
  beat()
  assert.equal(sister.health, 6)
  assert.equal(moth.health, 4)
  assert.equal(knight.health, 50 + mothHeal.amount)

  // The warden's fire reaches the moth; once it is gone the knight stays wounded.
  b.spells.witchfire.range = 2000
  moth.health = 0.1
  knight.health = 50
  b.player = { x: moth.x - 30, y: moth.y }
  b.elapsed = 1
  b.step(1 / 60, 0, 0)
  assert.ok(!b.foes.includes(moth))
  b.spells.witchfire.range = 0
  b.foes = [knight]
  knight.health = 50
  for (let i = 0; i < 240; i++) {
    b.elapsed = 1
    assert.deepEqual(b.step(1 / 60, 0, 0).filter(event => event.type === 'mend'), [])
    b.foes = [knight]
  }
  assert.equal(knight.health, 50)
})

test('a moth hangs back at its distance instead of charging in', () => {
  const far = duel('moth', mothHeal.keep + 150)
  far.step(240)
  assert.ok(Math.abs(far.foe.x - far.b.player.x - mothHeal.keep) < 4)
  const near = duel('moth', 40)
  near.step(240)
  const gap = near.foe.x - near.b.player.x
  assert.ok(gap >= mothHeal.keep - 62 && gap <= mothHeal.keep)
  assert.equal(near.b.armor, MAX_ARMOR)
})

// --- Blessings.

test('a blessing is never offered twice for the same spell, and waits behind a reliquary', () => {
  const b = playing(() => 0.5)
  b.spells.witchfire.range = 0
  b.blessed.witchfire = true
  b.boons = 1
  b.step(1 / 60, 0, 0)
  // Nothing left to bless: the boon lapses without stopping the run.
  assert.equal(b.phase, 'playing')
  assert.equal(b.boons, 0)

  learn(b, 'seeds')
  b.boons = 1
  b.reliquaries = [{ ...b.player }]
  b.step(1 / 60, 0, 0)
  assert.ok(b.openingChest && !b.blessing)
  b.choose(0)
  assert.ok(b.blessing)
  assert.deepEqual(b.offer, [{ kind: 'bless', spell: 'seeds' }])
  b.choose(0)
  assert.equal(b.phase, 'playing')
})

test('blessed witchfire blooms on the target and scorches the foes beside it', () => {
  const fire = blessed => {
    const b = hero('duelist')
    learn(b, 'witchfire')
    b.spells.moonblade.range = 0
    if (blessed) b.blessed.witchfire = true
    const target = dummy(b, 50)
    const beside = dummy(b, 50 + blessings.witchfire.radius - 10)
    const apart = dummy(b, 50, blessings.witchfire.radius + 10)
    const events = b.step(0, 0, 0).filter(event => event.type === 'bloom')
    return { hits: [target, beside, apart].map(hurt), events, target }
  }
  assert.deepEqual(fire(false).hits, [witchfire.damage, 0, 0])
  assert.deepEqual(fire(false).events, [])
  const { hits, events, target } = fire(true)
  assert.deepEqual(hits, [witchfire.damage, witchfire.damage * blessings.witchfire.share, 0])
  assert.deepEqual(events, [{ type: 'bloom', at: { x: target.x, y: target.y }, radius: blessings.witchfire.radius }])
})

test('a blessed moon blade leaves a trail that keeps cutting where the swing was', () => {
  const swing = blessed => {
    const b = hero('duelist')
    if (blessed) b.blessed.moonblade = true
    b.armor = Infinity
    // The nearer foe draws the swing; the farther one stands behind it.
    const ahead = dummy(b, 40)
    const behind = dummy(b, -(spells.moonblade.range - 20))
    b.step(0, 0, 0)
    // Stop the blade from swinging again, then walk away from the place of the swing.
    b.timers.moonblade = 99
    for (let i = 0; i < 90; i++) {
      b.timers.moonblade = 99
      b.step(1 / 60, 0, -1)
      b.foes = [ahead, behind]
    }
    return { hits: [ahead, behind].map(hurt), b }
  }
  const { damage } = spells.moonblade
  assert.deepEqual(swing(false).hits, [damage, 0])
  const { hits, b } = swing(true)
  const { life, beat, share } = blessings.moonblade
  const cuts = Math.round(life / beat)
  assert.ok(Math.abs(hits[0] - damage * (1 + cuts * share)) < 1e-9, String(hits[0]))
  assert.equal(hits[1], 0)
  assert.deepEqual(b.trails, [])
})

test('a blessed toll sends a second, weaker stroke from where the hero stands then', () => {
  const ring = blessed => {
    const b = hero('ringer')
    if (blessed) b.blessed.toll = true
    b.armor = Infinity
    const foe = dummy(b, 30)
    const tolls = []
    for (let i = 0; i < Math.round(blessings.toll.delay * 60) + 4; i++) {
      tolls.push(...b.step(1 / 60, 0, 0).filter(event => event.type === 'toll'))
      b.timers.toll = 99
      b.foes = [foe]
      // Keep the foe in reach of the echo despite the push.
      foe.x = b.player.x + 30
    }
    return { tolls: tolls.length, hurt: hurt(foe), b }
  }
  const { damage } = spells.toll
  assert.deepEqual([ring(false).tolls, ring(false).hurt], [1, damage])
  const echo = ring(true)
  assert.equal(echo.tolls, 2)
  assert.ok(Math.abs(echo.hurt - damage * (1 + blessings.toll.share)) < 1e-9)
  assert.deepEqual(echo.b.echoes, [])
})

test('a blessed seed burst wakes the seeds near it, and those wake theirs', () => {
  const sow = blessed => {
    const b = hero('warden')
    b.spells.witchfire.range = 0
    learn(b, 'seeds')
    if (blessed) b.blessed.seeds = true
    const gap = blessings.seeds.radius - 20
    const x = b.player.x + 300
    b.seeds = [0, 1, 2].map(i => ({ x: x + i * gap, y: b.player.y, life: 9 }))
    b.seeds.push({ x: x + 2 * gap + blessings.seeds.radius + 40, y: b.player.y, life: 9 })
    const first = makeFoe('briarling', x, b.player.y, 0, 1e9)
    const third = makeFoe('briarling', x + 2 * gap, b.player.y + 20, 0, 1e9)
    // Standing near the third seed but not close enough to set it off itself.
    third.y = b.player.y + spells.seeds.range - 10
    b.foes = [first, third]
    const bursts = b.step(1 / 60, 0, 0).filter(event => event.type === 'burst')
    return { bursts: bursts.length, left: b.seeds.length, hits: [first, third].map(hurt) }
  }
  assert.ok(spells.seeds.range - 10 > seedRule.trigger)
  assert.deepEqual(sow(false), { bursts: 1, left: 3, hits: [spells.seeds.damage, 0] })
  assert.deepEqual(sow(true), { bursts: 3, left: 1, hits: [spells.seeds.damage, spells.seeds.damage] })
})

test('blessed fireflies light a second swarm across the ring', () => {
  const b = hero('warden')
  b.spells.witchfire.range = 0
  learn(b, 'fireflies')
  assert.equal(b.swarmSize, fireflyRule.count)
  b.blessed.fireflies = true
  assert.equal(b.swarmSize, fireflyRule.count * blessings.fireflies.swarms)
  // Twice as many spirits, evenly spaced: a foe under the first and one under
  // the next are both stung at once, and a foe halfway between them is not.
  const { range, damage } = spells.fireflies
  const gap = (2 * Math.PI) / b.swarmSize
  const at = turn => dummy(b, Math.cos(turn) * range, Math.sin(turn) * range)
  const first = at(0), next = at(gap), between = at(gap / 2)
  assert.ok(2 * range * Math.sin(gap / 4) > fireflyRule.hit)
  b.step(0, 0, 0)
  assert.deepEqual([first, next, between].map(hurt), [damage, damage, 0])
})

// --- Step 3.5: reaching the Duchess and her gates with every spell.

test('every spell can reach a sprouted gate and the Duchess without touching them', () => {
  for (const spell of ['witchfire', 'moonblade', 'toll', 'seeds', 'fireflies']) {
    for (const target of ['portal', 'duchess']) {
      const { b, lady, run } = only('nothing')
      const first = b.loadout[0]
      if (spell !== first) learn(b, spell)
      else b.spells[first] = { ...spells[first] }
      b.armor = MAX_ARMOR
      lady.speed = 0
      lady.health = lady.full = 1e9
      const gate = makeFoe('portal', 600, 700, 0, 1e9)
      gate.timer = 1e9
      const foe = target === 'portal' ? gate : lady
      b.foes = [foe]
      if (foe !== lady) b.foes.unshift(Object.assign(lady, { x: 1800, y: 200 }))
      // Stand a safe step outside the target's reach, facing it.
      const stand = spell === 'fireflies' ? spells.fireflies.range : foes[target].reach + 16
      b.player = { x: foe.x, y: foe.y + stand }
      b.facing = -Math.PI / 2
      const start = foe.health
      const stood = { x: lady.x, y: lady.y }
      // Seeds need a hero on the move: pace sideways beside the target.
      for (let i = 0; i < 180; i++) {
        run(1, spell === 'seeds' ? (Math.floor(i / 20) % 2 ? -1 : 1) : 0, 0)
        // She is held where she stands.
        Object.assign(lady, stood)
        if (spell === 'moonblade') b.facing = -Math.PI / 2
      }
      assert.ok(foe.health < start, spell + ' cannot hurt the ' + target)
      assert.equal(b.armor, MAX_ARMOR, spell + ' had to touch the ' + target)
    }
  }
})

test('a seed sets off under a rooted target from anywhere in its blast, but still needs a walker to step on it', () => {
  const { b } = inDuel()
  b.spells.witchfire.range = 0
  b.portalIn = 1e9
  learn(b, 'seeds')
  const gate = makeFoe('portal', 600, 700, 0, 1e9)
  gate.timer = 1e9
  b.foes.push(gate)
  const { range, damage } = spells.seeds
  assert.ok(range > seedRule.trigger)
  b.seeds = [
    { x: gate.x + range - 6, y: gate.y, life: 9 },
    { x: gate.x + range + 30, y: gate.y, life: 9 },
  ]
  const walker = makeFoe('briarling', gate.x + range + 30 + seedRule.trigger + 10, gate.y, 0, 1e9)
  b.foes.push(walker)
  const bursts = b.step(1 / 60, 0, 0).filter(event => event.type === 'burst')
  assert.equal(bursts.length, 1)
  assert.equal(gate.full - gate.health, damage)
  assert.equal(b.seeds.length, 1)
  assert.equal(hurt(walker), 0)
})

test('blessings and relics earned before dawn still work in the duel', () => {
  const b = playing()
  b.blessed.witchfire = true
  b.relics.ring = 2
  dawn(b)
  b.step(1 / 60, 0, 0)
  assert.deepEqual(b.blessed, { witchfire: true })
  assert.deepEqual(b.relics, { ring: 2 })
  // A spark at a gate blooms onto a briarling standing beside it.
  const gate = makeFoe('portal', 600, 700, 0, 1e9)
  gate.timer = 1e9
  const beside = makeFoe('briarling', gate.x + 30, gate.y, 0, 1e9)
  b.foes.push(gate, beside)
  b.player = { x: gate.x - 60, y: gate.y }
  b.timers.witchfire = 0
  b.immunity = 9
  const events = b.step(1 / 60, 0, 0)
  assert.ok(events.some(event => event.type === 'bloom'))
  assert.equal(hurt(beside), witchfire.damage * blessings.witchfire.share)
})

// --- Step 3.6: difficulties and starting relics.

test('a harder difficulty makes every foe tougher', () => {
  assert.deepEqual(difficulties.map(level => level.toughness > 0), [true, true, true])
  assert.ok(difficulties[1].toughness > difficulties[0].toughness)
  assert.ok(difficulties[2].toughness > difficulties[1].toughness)
  for (const [index, { toughness }] of difficulties.entries()) {
    const b = new Battle(() => 0.5, 'warden', index + 1)
    b.phase = 'playing'
    assert.equal(b.difficulty, index + 1)
    b.elapsed = 40
    b.step(0, 0, 0)
    const first = b.foes.find(foe => foe.kind === 'briarling')
    assert.ok(Math.abs(first.health - (briarling.health + 40 * briarling.healthGrowth) * toughness) < 1e-9)
    dawn(b)
    b.step(1 / 60, 0, 0)
    assert.ok(Math.abs(b.duchess.health - foes.duchess.health * toughness) < 1e-9)
  }
  assert.equal(new Battle().difficulty, 1)
})

test('from the second difficulty every third group is matched from the opposite side', () => {
  const groups = level => {
    const b = new Battle(seeded(3), 'warden', level)
    b.phase = 'playing'
    b.spells.witchfire.range = 0
    b.armor = Infinity
    const sides = []
    // Count briarlings of the first wave, burst by burst, and note where each stands.
    const every = waves[0].every
    for (let burst = 1; burst <= 6; burst++) {
      b.foes = []
      while (b.foes.length === 0) b.step(1 / 60, 0, 0)
      const camera = b.camera()
      sides.push(b.foes.map(foe =>
        foe.x < camera.x ? 'left' : foe.x > camera.x + view.width ? 'right' : foe.y < camera.y ? 'top' : 'bottom',
      ))
      assert.ok(b.elapsed < burst * every + 0.1)
    }
    return sides
  }
  assert.equal(difficulties[0].flankEvery, 0)
  assert.equal(difficulties[1].flankEvery, 3)
  assert.deepEqual(groups(1).map(sides => sides.length), [1, 1, 1, 1, 1, 1])
  const flanked = groups(2)
  assert.deepEqual(flanked.map(sides => sides.length), [1, 1, 2, 1, 1, 2])
  const opposite = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }
  for (const sides of flanked.filter(entry => entry.length === 2)) assert.equal(sides[1], opposite[sides[0]])
})

test('on the third difficulty every wave starts earlier and overlaps the one before', () => {
  const { early } = difficulties[2]
  assert.ok(early > 0)
  assert.equal(difficulties[1].early, 0)
  const boars = waves.find(wave => wave.kind === 'boar').from
  const seen = level => {
    const b = new Battle(seeded(), 'warden', level)
    b.phase = 'playing'
    b.spells.witchfire.range = 0
    b.armor = Infinity
    b.elapsed = boars - early - 1
    b.step(0, 0, 0)
    b.foes = []
    advance(b, 120)
    return b.foes.some(foe => foe.kind === 'boar')
  }
  assert.deepEqual([seen(1), seen(2), seen(3)], [false, false, true])
})

test('a hero who has won before may start with their own relic', () => {
  for (const id of heroIds) {
    const plain = new Battle(() => 0.5, id)
    assert.deepEqual(plain.relics, {})
    assert.equal(plain.armor, MAX_ARMOR)
    const geared = new Battle(() => 0.5, id, 1, true)
    assert.deepEqual(geared.relics, { [heroes[id].variant]: 1 })
    assert.ok(relicIds.includes(heroes[id].variant))
    assert.equal(geared.armor, geared.maxArmor)
  }
  // The bellringer's cloak arrives as a whole sixth pip.
  assert.equal(new Battle(() => 0.5, 'ringer', 1, true).armor, MAX_ARMOR + 1)
  assert.equal(new Set(heroIds.map(id => heroes[id].variant)).size, heroIds.length)
})

// --- Found by simulation: one cast striking the same foe twice.

test('a foe felled by the bloom of a spark is not struck again when the spark leaps to it', () => {
  const b = hero('warden')
  b.blessed.witchfire = true
  // The third spark both blooms and leaps: the frail neighbour is named twice.
  b.sparks = heroes.warden.chain - 1
  const target = dummy(b, 50)
  const frail = makeFoe('briarling', b.player.x + 50 + 30, b.player.y, 0, 0.1)
  b.foes.push(frail)
  // A bystander far away, last in the list, must not vanish in the frail foe's place.
  const bystander = dummy(b, 0, 900)
  const events = b.step(0, 0, 0)
  assert.deepEqual(events.map(event => event.type), ['shot', 'bloom', 'kill', 'chain'])
  assert.ok(b.foes.includes(target) && b.foes.includes(bystander))
  assert.ok(!b.foes.includes(frail))
  assert.equal(b.kills, 1)
  assert.equal(b.embers.length, 1)
  assert.equal(hurt(bystander), 0)
})

// --- Step 5.1: a boss every three minutes.

// A quiet, unkillable hero a moment before the given boss is due.
function before(index, random = seeded()) {
  const b = new Battle(random)
  b.phase = 'playing'
  b.spells.witchfire.range = 0
  b.armor = Infinity
  b.bossIndex = index
  b.calm = bossRule.every - 0.05
  return b
}

test('the bosses come in a fixed order, three minutes apart, the Duchess last', () => {
  assert.deepEqual(bossIds, ['mass', 'sentinel', 'retinue', 'guard', 'duchess'])
  assert.equal(bossRule.every, 180)
  const b = new Battle(seeded())
  b.phase = 'playing'
  b.spells.witchfire.range = 0
  b.armor = Infinity
  assert.deepEqual(b.nextBoss, { boss: 'mass', inSeconds: 180 })
  assert.equal(b.boss, undefined)
  // Nothing comes early.
  const early = []
  while (b.elapsed < 179.9) early.push(...b.step(1 / 30, 0, 0).filter(event => event.type === 'boss'))
  assert.deepEqual(early, [])
  assert.ok(Math.abs(b.nextBoss.inSeconds - (180 - b.elapsed)) < 1e-6)
  const arrival = []
  while (b.elapsed < 180.2) arrival.push(...b.step(1 / 30, 0, 0).filter(event => event.type === 'boss'))
  assert.deepEqual(arrival, [{ type: 'boss', boss: 'mass' }])
  assert.equal(b.boss.kind, 'mass')
  assert.equal(b.bossIndex, 1)
  assert.equal(b.stage, 'court')
  // It walks in from beyond the view like any other foe.
  for (const id of ['mass', 'sentinel', 'retinue']) {
    assert.ok(foes[id].health > 2 * foes.knight.health)
    assert.ok(foes[id].speed > 0)
  }
})

test('the count to the next boss stands still while a boss is in the court', () => {
  const b = before(0)
  advance(b, 6)
  const boss = b.boss
  assert.equal(boss.kind, 'mass')
  assert.equal(b.calm, 0)
  assert.deepEqual(b.nextBoss, { boss: 'sentinel', inSeconds: 180 })
  // Four minutes with the boss alive: no second boss, no count, but the waves go on.
  const others = () => b.foes.filter(foe => foe !== boss).length
  const start = others()
  const events = []
  for (let i = 0; i < 240 * 30; i++) {
    events.push(...b.step(1 / 30, 0, 0).filter(event => event.type === 'boss'))
    if (b.foes.length > 40) b.foes = [boss]
  }
  assert.deepEqual(events, [])
  assert.equal(b.calm, 0)
  assert.equal(b.bossIndex, 1)
  assert.ok(b.elapsed > 240)
  assert.ok(others() + start > 0)
  assert.ok(b.foes.some(foe => foe.kind === 'briarling'))

  // Felled: the count starts from nothing and the next boss comes three minutes later.
  boss.health = 0.1
  b.spells.witchfire.range = 4000
  b.foes = [boss]
  b.timers.witchfire = 0
  const felled = b.step(1 / 30, 0, 0)
  assert.deepEqual(felled.filter(event => event.type === 'felled').map(event => event.boss), ['mass'])
  assert.equal(b.felled, 1)
  assert.equal(b.boss, undefined)
  b.spells.witchfire.range = 0
  const at = b.elapsed
  const next = []
  for (let i = 0; i < 200 * 30 && !next.length; i++) {
    if (b.phase === 'choosing') b.choose(0)
    next.push(...b.step(1 / 30, 0, 0).filter(event => event.type === 'boss'))
    b.embers = []
    if (b.foes.length > 40) b.foes = b.foes.filter(foe => foe.kind === 'sentinel')
  }
  assert.deepEqual(next, [{ type: 'boss', boss: 'sentinel' }])
  assert.ok(Math.abs(b.elapsed - at - 180) < 0.2)
})

test('after a pause the count to the boss continues from the same second', () => {
  const play = pauseAt => {
    const b = before(1, seeded(9))
    b.calm = bossRule.every - 2
    for (let frame = 0; frame < 300; frame++) {
      if (frame === pauseAt) {
        b.phase = 'paused'
        advance(b, 400, 1, 1)
        b.phase = 'playing'
      }
      b.step(1 / 60, 0, 0)
    }
    return JSON.stringify(b)
  }
  const straight = play(-1)
  assert.equal(play(60), straight)
  assert.equal(play(125), straight)
  assert.ok(JSON.parse(straight).foes.some(foe => foe.kind === 'sentinel'))
})

test('a felled boss blesses one learned spell, and leaves a reliquary when none is left to bless', () => {
  const fell = blessed => {
    const b = playing(() => 0.5)
    learn(b, 'toll')
    b.timers.toll = 9
    Object.assign(b.blessed, blessed)
    const boss = makeFoe('mass', b.player.x + 80, b.player.y, 0, 0.1)
    b.foes = [boss]
    b.spells.witchfire.range = 2000
    const events = b.step(0, 0, 0)
    return { b, events, at: { x: boss.x, y: boss.y } }
  }
  const first = fell({})
  assert.deepEqual(first.events.map(event => event.type), ['shot', 'kill', 'felled'])
  assert.equal(first.b.boons, 1)
  assert.deepEqual(first.b.reliquaries, [])
  assert.equal(first.b.embers.at(-1).value, foes.mass.ember)
  // The blessing is offered on the next step, one card per learned spell.
  first.b.embers = []
  first.b.spells.witchfire.range = 0
  first.b.step(1 / 60, 0, 0)
  assert.ok(first.b.blessing)
  assert.deepEqual(first.b.offer, [{ kind: 'bless', spell: 'witchfire' }, { kind: 'bless', spell: 'toll' }])
  first.b.choose(1)
  first.b.choose(1)
  assert.equal(first.b.phase, 'playing')
  assert.deepEqual(first.b.blessed, { toll: true })

  // One spell still unblessed: a blessing. Both blessed: a reliquary.
  assert.equal(fell({ toll: true }).b.boons, 1)
  const full = fell({ toll: true, witchfire: true })
  assert.equal(full.b.boons, 0)
  assert.deepEqual(full.b.reliquaries, [full.at])
  assert.deepEqual(full.events.map(event => event.type), ['shot', 'bloom', 'kill', 'felled', 'chest'])
})

test('a boss is not mended by a moth nor thrown back by the toll, and a run can be lost to it', () => {
  const { b, moth, beat } = ward([['mass', 60, 50]])
  const boss = b.foes[1]
  assert.deepEqual(beat(), [])
  assert.equal(boss.health, 50)
  assert.ok(b.foes.includes(moth))

  const ringer = hero('ringer')
  const big = makeFoe('guard', ringer.player.x + 40, ringer.player.y, 0, 1e9)
  ringer.foes = [big]
  ringer.immunity = 9
  ringer.step(0, 0, 0)
  assert.equal(big.x, ringer.player.x + 40)
  assert.equal(1e9 - big.health, spells.toll.damage)

  const doomed = before(2)
  doomed.armor = 1
  advance(doomed, 6)
  const boss2 = doomed.boss
  Object.assign(boss2, doomed.player)
  doomed.step(1 / 60, 0, 0)
  assert.equal(doomed.phase, 'lost')
  assert.equal(doomed.stage, 'court')
})

test('the Duchess is the fifth boss: she comes when her turn is due and felling her wins the run', () => {
  const b = before(4)
  const events = []
  for (let i = 0; i < 6; i++) events.push(...b.step(1 / 60, 0, 0))
  assert.deepEqual(events.map(event => event.type).filter(type => type === 'boss' || type === 'duel'), ['boss', 'duel'])
  assert.equal(b.stage, 'duel')
  assert.equal(b.boss.kind, 'duchess')
  assert.equal(b.nextBoss, undefined)
  assert.equal(b.bossIndex, bossIds.length)
  // No boss after her, however long the duel lasts.
  b.armor = Infinity
  b.spells.witchfire.range = 0
  const later = []
  for (let i = 0; i < 400 * 30; i++) later.push(...b.step(1 / 30, 0, 0).filter(event => event.type === 'boss'))
  assert.deepEqual(later, [])

  const { b: won, lady } = inDuel()
  won.spells.witchfire.range = 4000
  won.felled = 4
  lady.health = 0.1
  won.timers.witchfire = 0
  const last = won.step(1 / 60, 0, 0)
  assert.deepEqual(last.map(event => event.type), ['shot', 'kill', 'felled'])
  assert.equal(won.phase, 'won')
  assert.equal(won.felled, 5)
  assert.equal(new Battle().felled, 0)
  assert.equal(new Battle().bossIndex, 0)
})

// --- Step 5.2: the Briar Mass.

// A still court with the Briar Mass standing far from the warden, and no waves.
function rolling(grown = 0) {
  const b = playing(() => 0.5)
  b.spells.witchfire.range = 0
  b.schedule.splice(0)
  b.calm = -1e9
  const mass = makeFoe('mass', b.player.x + 400, b.player.y, 0, foes.mass.health)
  for (let i = 0; i < grown; i++) {
    mass.grown++
    mass.health += massRule.health
    mass.full += massRule.health
  }
  b.foes = [mass]
  return { b, mass }
}

test('the Briar Mass swallows a briarling it rolls over, but nothing bigger', () => {
  const { b, mass } = rolling()
  const near = kind => makeFoe(kind, mass.x + 10, mass.y, 0, 50)
  const others = ['boar', 'knight', 'marked', 'archer', 'moth'].map(near)
  // A briarling just beyond its reach is safe; one inside is swallowed.
  const far = makeFoe('briarling', mass.x - foes.mass.reach - 2, mass.y, 0, 50)
  b.foes.push(...others, far)
  for (const foe of others) foe.timer = 1e9
  assert.deepEqual(b.step(0, 0, 0), [])
  assert.equal(mass.grown, 0)
  far.x += 4
  const events = b.step(0, 0, 0)
  assert.deepEqual(events, [{ type: 'absorb', from: { x: far.x, y: far.y }, to: { x: mass.x, y: mass.y } }])
  assert.deepEqual(b.foes, [mass, ...others])
  // The swallowed foe is not banished: no ember, no kill.
  assert.deepEqual(b.embers, [])
  assert.equal(b.kills, 0)
  assert.deepEqual(massRule.eats, ['briarling'])
  // Any other foe that touches a briarling leaves it alone.
  const plain = rolling()
  plain.b.foes = [makeFoe('knight', 300, 300, 0, 50), makeFoe('briarling', 300, 300, 0, 50)]
  plain.b.step(0, 0, 0)
  assert.equal(plain.b.foes.length, 2)
})

test('each swallowed briarling changes the size, health, speed and bite of the Briar Mass once', () => {
  const { b, mass } = rolling()
  mass.speed = foes.mass.speed
  mass.health = 100
  const state = () => [mass.grown, b.reach(mass), mass.health, mass.full, mass.speed, b.bite(mass)]
  assert.deepEqual(state(), [0, foes.mass.reach, 100, foes.mass.health, foes.mass.speed, 1])
  const feed = () => b.foes.push(makeFoe('briarling', mass.x, mass.y, 0, 1), makeFoe('briarling', mass.x, mass.y, 0, 1))
  feed()
  b.step(0, 0, 0)
  const once = [1, foes.mass.reach + massRule.reach, 100 + massRule.health, foes.mass.health + massRule.health, foes.mass.speed - massRule.slow, 1]
  assert.deepEqual(state(), once)
  assert.equal(b.foes.length, 2)
  // The second waits for the mass to finish the first.
  b.step(0, 0, 0)
  assert.deepEqual(state(), once)
  for (let i = 0; i < Math.round(massRule.pause * 60) - 1; i++) b.step(1 / 60, 0, 0)
  assert.equal(mass.grown, 1)
  mass.x = b.player.x + 400
  b.foes[1].x = mass.x
  b.step(2 / 60, 0, 0)
  assert.equal(mass.grown, 2)
  assert.equal(b.foes.length, 1)

  // Its touch takes one more pip for every `biteEvery` swallowed.
  for (const [grown, bite] of [[0, 1], [massRule.biteEvery - 1, 1], [massRule.biteEvery, 2], [massRule.cap, 1 + Math.floor(massRule.cap / massRule.biteEvery)]]) {
    const { b, mass } = rolling(grown)
    assert.equal(b.bite(mass), bite)
    // It reaches the warden from as far as it has grown.
    mass.x = b.player.x + b.reach(mass) + 1
    b.step(0, 0, 0)
    assert.equal(b.armor, MAX_ARMOR)
    mass.x -= 2
    b.step(0, 0, 0)
    assert.equal(b.armor, MAX_ARMOR - bite)
    // The moment of mercy holds against the next touch.
    b.step(0.1, 0, 0)
    assert.equal(b.armor, MAX_ARMOR - bite)
    assert.equal(b.phase, 'playing')
  }
  // A bite deeper than the armor left ends the run at nothing, not below.
  const last = rolling(massRule.cap)
  last.b.armor = 1
  Object.assign(last.mass, last.b.player)
  last.b.step(0, 0, 0)
  assert.equal(last.b.armor, 0)
  assert.equal(last.b.phase, 'lost')
  // Ordinary foes still take one pip.
  assert.equal(b.bite(makeFoe('knight', 0, 0, 0, 1)), 1)
  assert.equal(b.reach(makeFoe('knight', 0, 0, 0, 1)), foes.knight.reach)
})

test('the Briar Mass stops growing at its cap, and does not grow in an empty court', () => {
  const { b, mass } = rolling()
  mass.speed = foes.mass.speed
  for (let i = 0; i < 30 * 60; i++) {
    if (b.foes.length < 4) b.foes.push(makeFoe('briarling', mass.x, mass.y, 0, 1))
    mass.x = b.player.x + 400
    b.step(1 / 60, 0, 0)
  }
  assert.equal(mass.grown, massRule.cap)
  assert.equal(b.reach(mass), foes.mass.reach + massRule.cap * massRule.reach)
  assert.equal(mass.full, foes.mass.health + massRule.cap * massRule.health)
  assert.equal(mass.speed, foes.mass.speed - massRule.cap * massRule.slow)
  // Grown, it is slow enough to walk around, and still moves.
  assert.ok(mass.speed > 0 && mass.speed < Math.min(...heroIds.map(id => heroes[id].speed)) / 3)
  assert.equal(b.bite(mass), 2)
  assert.ok(b.bite(mass) < MAX_ARMOR)
  // Briarlings lying on it are left alone now.
  assert.ok(b.foes.filter(foe => foe.kind === 'briarling').length >= 3)

  const empty = rolling()
  empty.mass.speed = foes.mass.speed
  const events = []
  for (let i = 0; i < 20 * 60; i++) {
    events.push(...empty.b.step(1 / 60, 0, 0))
    empty.mass.x = Math.max(empty.mass.x, empty.b.player.x + 200)
  }
  assert.deepEqual(events, [])
  assert.deepEqual([empty.mass.grown, empty.mass.health, empty.mass.speed], [0, foes.mass.health, foes.mass.speed])
  assert.equal(empty.b.foes.length, 1)
})

test('the third minute brings the Briar Mass among the wave, and it feeds on it', () => {
  const b = before(0, seeded(4))
  const events = []
  for (let i = 0; i < 40 * 30 && (b.boss?.grown ?? 0) < 3; i++) events.push(...b.step(1 / 30, 0, 0))
  assert.equal(b.boss.kind, 'mass')
  assert.equal(b.boss.grown, 3)
  assert.equal(events.filter(event => event.type === 'absorb').length, 3)
  assert.equal(b.boss.full, foes.mass.health + 3 * massRule.health)
  // Felling a grown mass is felling the boss all the same.
  b.boss.health = 0.1
  b.spells.witchfire.range = 4000
  b.timers.witchfire = 0
  b.foes = [b.boss]
  assert.ok(b.step(1 / 30, 0, 0).some(event => event.type === 'felled' && event.boss === 'mass'))
})

// --- Step 5.3: the Sleepless Warder.

// A still court with the Warder beside the warden, no waves, and witchfire ready to fire.
function watch(health = 1) {
  const b = playing(() => 0.5)
  b.schedule.splice(0)
  b.calm = -1e9
  b.immunity = 1e9
  const warder = makeFoe('sentinel', b.player.x + 120, b.player.y, 0, foes.sentinel.health)
  warder.health = health
  b.foes = [warder]
  b.spells.witchfire.range = 2000
  b.timers.witchfire = 0
  return { b, warder }
}
// Steps until an event of the given type comes, and returns everything seen on the way.
function until(b, type, limit = 60 * 60) {
  const seen = []
  for (let i = 0; i < limit && !seen.some(event => event.type === type); i++) {
    if (b.phase === 'choosing') b.choose(0)
    seen.push(...b.step(1 / 60, 0, 0))
  }
  return seen
}

test('the Sleepless Warder rises exactly twice, whole and quicker each time, and blesses only after the third fall', () => {
  assert.deepEqual(warderRule.lives, 3)
  const { b, warder } = watch()
  const speeds = []
  for (let life = 1; life < warderRule.lives; life++) {
    const fall = until(b, 'fall')
    assert.deepEqual(fall.filter(event => event.type !== 'shot'), [{ type: 'fall', at: { x: warder.x, y: warder.y }, falls: life }])
    assert.deepEqual([warder.mode, warder.health, warder.falls, warder.timer], ['down', 0, life, warderRule.rest])
    // Not banished, not felled, nothing dropped, no blessing yet.
    assert.deepEqual([b.kills, b.felled, b.boons, b.embers.length, b.reliquaries.length], [0, 0, 0, 0, 0])
    assert.equal(b.boss, warder)
    const at = b.elapsed
    const rise = until(b, 'rise')
    assert.deepEqual(rise.filter(event => event.type !== 'shot'), [{ type: 'rise', at: { x: warder.x, y: warder.y } }])
    assert.ok(Math.abs(b.elapsed - at - warderRule.rest) < 0.02)
    // Whole again; the spark of the same step may already have landed.
    const sparks = rise.filter(event => event.type === 'shot').length
    assert.deepEqual([warder.mode, warder.health], ['chase', foes.sentinel.health - sparks * b.spells.witchfire.damage])
    assert.equal(warder.full, foes.sentinel.health)
    speeds.push(warder.speed)
    warder.speed = 0
    warder.health = 1
  }
  assert.deepEqual(speeds, [1 + warderRule.quicken, 1 + 2 * warderRule.quicken].map(by => foes.sentinel.speed * by))
  assert.ok(foes.sentinel.speed < speeds[0] && speeds[0] < speeds[1])
  // Even on its last life the warden can still outrun it.
  assert.ok(speeds[1] < Math.min(...heroIds.map(id => heroes[id].speed)))

  // The third fall is the end of it.
  const last = until(b, 'felled')
  assert.deepEqual(last.filter(event => event.type !== 'shot').map(event => event.type), ['kill', 'felled'])
  assert.deepEqual([b.kills, b.felled, b.boons, b.embers.length], [1, 1, 1, 1])
  assert.equal(b.boss, undefined)
  assert.deepEqual(b.foes, [])
  assert.deepEqual(until(b, 'rise', 600).filter(event => event.type === 'rise' || event.type === 'fall'), [])
})

test('a blow far beyond its health costs the Sleepless Warder one life, not two', () => {
  const { b, warder } = watch(foes.sentinel.health)
  b.spells.witchfire.damage = 1e6
  // A blessed spark blooms on it and leaps: several blows land in the same cast.
  b.blessed.witchfire = true
  const other = makeFoe('knight', warder.x + 20, warder.y, 0, 1e9)
  b.foes.push(other)
  b.sparks = 2
  const events = b.step(0, 0, 0)
  assert.equal(events.filter(event => event.type === 'fall').length, 1)
  assert.deepEqual([warder.falls, warder.health, warder.mode], [1, 0, 'down'])
  assert.ok(b.foes.includes(warder))
})

test('nothing aims at or wounds the Sleepless Warder while it lies, and it wounds no one', () => {
  for (const spell of spellIds) {
    const { b, warder } = watch()
    b.immunity = 0
    until(b, 'fall')
    assert.equal(warder.mode, 'down')
    // Stand on top of it with every spell tuned to hit.
    learn(b, spell)
    Object.assign(b.spells[spell], { damage: 50, range: 400, cooldown: 0.05 })
    b.blessed[spell] = true
    Object.assign(b.player, { x: warder.x, y: warder.y })
    const events = []
    for (let i = 0; i < Math.round((warderRule.rest - 0.5) * 60); i++) events.push(...b.step(1 / 60, i % 2 ? 1 : -1, 0))
    assert.deepEqual([warder.mode, warder.health, warder.falls], ['down', 0, 1], spell)
    assert.deepEqual(events.filter(event => ['shot', 'kill', 'fall', 'burst', 'sting', 'chain'].includes(event.type)), [], spell)
    assert.equal(b.armor, MAX_ARMOR, spell)
    assert.ok(Math.hypot(warder.x - b.player.x, warder.y - b.player.y) < 2)
    // A foe beside it is still fair game.
    const near = makeFoe('briarling', warder.x + 30, warder.y, 0, 1)
    b.foes.push(near)
    until(b, 'kill', 60)
    assert.ok(!b.foes.includes(near), spell)
    assert.equal(warder.health, 0, spell)
  }
  // Risen on top of the warden, it wounds again.
  const { b, warder } = watch()
  b.immunity = 0
  b.spells.witchfire.damage = 0.5
  until(b, 'fall')
  b.spells.witchfire.range = 0
  Object.assign(b.player, { x: warder.x, y: warder.y })
  until(b, 'rise')
  assert.equal(b.armor, MAX_ARMOR - 1)
})

test('the sixth minute brings the Sleepless Warder, and the count to the next boss waits through all its lives', () => {
  const b = before(1)
  b.schedule.splice(0)
  advance(b, 6)
  const warder = b.boss
  assert.equal(warder.kind, 'sentinel')
  assert.equal(warder.full, foes.sentinel.health)
  b.spells.witchfire.range = 4000
  b.spells.witchfire.damage = 1e6
  until(b, 'fall')
  until(b, 'rise')
  assert.equal(b.calm, 0)
  assert.equal(b.boss, warder)
  until(b, 'felled')
  assert.equal(warder.falls, warderRule.lives - 1)
  assert.equal(b.felled, 1)
  b.spells.witchfire.range = 0
  until(b, 'none', 60)
  assert.ok(b.calm > 0)
  assert.deepEqual(b.nextBoss.boss, 'retinue')
})

// --- Step 5.4: the Stone Retinue.

// A still court with the great guardian beside the warden, no waves, and a spell that fells at a touch.
function quarry(random = () => 0.5) {
  const b = playing(random)
  b.schedule.splice(0)
  b.calm = -1e9
  b.immunity = 1e9
  const great = makeFoe('retinue', b.player.x + 120, b.player.y, 0, foes.retinue.health)
  b.foes = [great]
  Object.assign(b.spells.witchfire, { range: 4000, damage: 1e6, cooldown: 0.01 })
  b.timers.witchfire = 0
  return { b, great }
}
const shards = (b, tier) => b.foes.filter(foe => foe.kind === 'retinue' && (tier === undefined || foe.tier === tier))

test('the great guardian breaks into exactly three, and each of those into exactly six', () => {
  const [great, middle, small] = retinueRule.tiers
  assert.deepEqual(retinueRule.tiers.map(tier => tier.shards), [3, 6, 0])
  assert.deepEqual([foes.retinue.health, foes.retinue.speed, foes.retinue.reach], [great.health, great.speed, great.reach])
  // The smaller, the quicker; the smaller, the frailer and the shorter its reach.
  assert.ok(great.speed < middle.speed && middle.speed < small.speed)
  assert.ok(small.speed < Math.min(...heroIds.map(id => heroes[id].speed)))
  assert.ok(great.health > middle.health && middle.health > small.health)
  assert.ok(great.reach > middle.reach && middle.reach > small.reach)

  const { b, great: first } = quarry()
  const at = { x: first.x, y: first.y }
  const events = b.step(0, 0, 0)
  assert.deepEqual(events.filter(event => event.type !== 'shot'), [
    { type: 'kill', at }, { type: 'split', at, tier: 0, shards: 3 },
  ])
  assert.equal(shards(b).length, 3)
  for (const shard of shards(b)) {
    assert.deepEqual([shard.tier, shard.health, shard.full, shard.speed, shard.mode], [1, middle.health, middle.health, middle.speed, 'fling'])
    assert.deepEqual([shard.x, shard.y], [at.x, at.y])
    assert.equal(b.reach(shard), middle.reach)
  }
  // They are thrown apart in a ring, then give chase.
  b.spells.witchfire.range = 0
  for (let i = 0; i < Math.round(retinueRule.fling * 60) + 2; i++) b.step(1 / 60, 0, 0)
  const thrown = retinueRule.fling * retinueRule.flingSpeed
  const turns = shards(b).map(shard => {
    assert.equal(shard.mode, 'chase')
    assert.ok(Math.hypot(shard.x - at.x, shard.y - at.y) > thrown - 12)
    return Math.atan2(shard.y - at.y, shard.x - at.x)
  })
  assert.ok(Math.abs(Math.cos(turns[1] - turns[0]) + 0.5) < 0.2)
  assert.ok(Math.abs(Math.cos(turns[2] - turns[1]) + 0.5) < 0.2)
  // Not felled, no blessing; the count to the next boss still stands.
  assert.deepEqual([b.felled, b.boons, b.kills], [0, 0, 1])
  assert.equal(b.boss.kind, 'retinue')

  // One middle shard gives six small ones, each of which leaves nothing behind.
  const one = shards(b, 1)[0]
  b.foes = [one]
  one.speed = 0
  b.spells.witchfire.range = 4000
  b.timers.witchfire = 0
  const second = b.step(0, 0, 0)
  assert.deepEqual(second.filter(event => event.type === 'split'), [{ type: 'split', at: { x: one.x, y: one.y }, tier: 1, shards: 6 }])
  assert.equal(shards(b, 2).length, 6)
  assert.equal(shards(b).length, 6)
  for (const shard of shards(b)) assert.deepEqual([shard.health, shard.speed, b.reach(shard)], [small.health, small.speed, small.reach])
  const before = b.foes.length
  b.foes[0].health = 0.1
  b.spells.witchfire.damage = 1
  b.timers.witchfire = 0
  // The nearest is not necessarily the wounded one, so fell whichever is struck.
  for (const shard of shards(b)) shard.health = 0.1
  const third = b.step(1 / 60, 0, 0)
  assert.deepEqual(third.filter(event => event.type === 'split'), [])
  // The warden's third spark may leap to a second shard.
  assert.ok(b.foes.length < before && b.foes.length >= before - 2)
})

test('the whole Stone Retinue is eighteen small shards, and only the last one fells the boss', () => {
  const { b } = quarry(seeded(3))
  const seen = { kill: 0, split: 0, felled: 0, small: 0 }
  let most = 0
  for (let i = 0; i < 4000 && !seen.felled; i++) {
    if (b.phase === 'choosing') { assert.equal(seen.felled, 0); b.choose(0); continue }
    // Until the step that ends it, nothing is felled and no blessing is owed.
    assert.deepEqual([b.felled, b.boons], [0, 0])
    const events = b.step(1 / 60, 0, 0)
    for (const event of events) if (event.type in seen) seen[event.type]++
    if (seen.felled) {
      assert.equal(events.at(-1).type, 'felled')
      assert.equal(shards(b).length, 0)
    }
    most = Math.max(most, shards(b).length)
  }
  // 1 great + 3 middle + 18 small banished; 1 + 3 of them broke apart.
  assert.deepEqual(seen, { kill: 22, split: 4, felled: 1, small: 0 })
  assert.deepEqual([b.kills, b.felled, b.boons], [22, 1, 1])
  assert.equal(b.boss, undefined)
  assert.ok(most <= 18)
  // Embers: one for each of the twenty-two, by generation.
  const [great, middle, small] = retinueRule.tiers
  const total = b.embers.reduce((sum, ember) => sum + ember.value, 0) + b.xp
  assert.ok(total >= 0)
  assert.equal(great.ember > middle.ember && middle.ember > small.ember, true)
})

test('a blow that fells several shards at once leaves the right number of the next', () => {
  // The toll strikes all three middle shards in the same cast.
  const b = hero('ringer')
  b.schedule.splice(0)
  b.calm = -1e9
  b.immunity = 1e9
  const three = [0, 1, 2].map(i => {
    const shard = makeFoe('retinue', b.player.x + 40 + i * 10, b.player.y, 0, 1)
    shard.tier = 1
    return shard
  })
  b.foes = [...three]
  const events = b.step(0, 0, 0)
  assert.equal(events.filter(event => event.type === 'kill').length, 3)
  assert.equal(events.filter(event => event.type === 'split').length, 3)
  assert.equal(events.filter(event => event.type === 'felled').length, 0)
  assert.equal(shards(b, 2).length, 18)
  assert.equal(shards(b).length, 18)
  // The newborn shards were not struck by the blow that made them.
  for (const shard of shards(b)) assert.equal(shard.health, shard.full)
  // The same blow on the last two small shards fells the boss once.
  b.foes = b.foes.slice(0, 2)
  for (const shard of b.foes) Object.assign(shard, { x: b.player.x + 30, y: b.player.y, mode: 'chase', speed: 0, health: 0.1 })
  b.timers.toll = 0
  const last = b.step(0, 0, 0)
  assert.equal(last.filter(event => event.type === 'kill').length, 2)
  assert.deepEqual(last.filter(event => event.type === 'felled').map(event => event.boss), ['retinue'])
  assert.deepEqual([b.felled, b.boons], [1, 1])
})

test('the health shown for the Stone Retinue counts every shard still to come', () => {
  const { b, great } = quarry()
  assert.equal(new Battle().bossLeft, 0)
  assert.equal(b.bossLeft, 1)
  const [g, m, s] = retinueRule.tiers
  const whole = g.health + 3 * m.health + 18 * s.health
  great.health = g.health / 2
  assert.ok(Math.abs(b.bossLeft - (whole - g.health / 2) / whole) < 1e-9)
  b.step(0, 0, 0)
  assert.ok(Math.abs(b.bossLeft - (3 * m.health + 18 * s.health) / whole) < 1e-9)
  b.foes = shards(b).slice(0, 1)
  assert.ok(Math.abs(b.bossLeft - (m.health + 6 * s.health) / whole) < 1e-9)
  b.foes[0].tier = 2
  b.foes[0].health = s.health / 2
  assert.ok(Math.abs(b.bossLeft - s.health / 2 / whole) < 1e-9)
  // Any other boss is simply its own health.
  const warder = makeFoe('sentinel', 0, 0, 0, 200)
  warder.health = 50
  b.foes = [warder]
  assert.equal(b.bossLeft, 0.25)
  warder.health = -5
  assert.equal(b.bossLeft, 0)

  // On a harder difficulty the shards are tougher by the same measure as the guardian.
  const hard = new Battle(() => 0.5, 'warden', 2)
  hard.phase = 'playing'
  hard.schedule.splice(0)
  hard.bossIndex = 2
  hard.calm = bossRule.every
  hard.spells.witchfire.range = 0
  hard.step(1 / 60, 0, 0)
  const tough = difficulties[1].toughness
  assert.equal(hard.boss.full, g.health * tough)
  assert.equal(hard.bossLeft, 1)
  Object.assign(hard.spells.witchfire, { range: 4000, damage: 1e6 })
  hard.timers.witchfire = 0
  hard.immunity = 1e9
  hard.step(0, 0, 0)
  assert.equal(shards(hard, 1).length, 3)
  for (const shard of shards(hard)) assert.equal(shard.full, m.health * tough)
  assert.ok(Math.abs(hard.bossLeft - (3 * m.health + 18 * s.health) / whole) < 1e-9)
})

test('a shard thrown toward a wall stays inside the court', () => {
  const { b, great } = quarry()
  Object.assign(b.player, { x: 60, y: 60 })
  Object.assign(great, { x: 24, y: 24 })
  b.step(0, 0, 0)
  b.spells.witchfire.range = 0
  for (let i = 0; i < 40; i++) b.step(1 / 60, 0, 0)
  for (const shard of shards(b)) {
    assert.ok(shard.x >= 22 && shard.y >= 22 && shard.x <= court.width - 22 && shard.y <= court.height - 22)
  }
  const far = quarry()
  Object.assign(far.b.player, { x: court.width - 60, y: court.height - 60 })
  Object.assign(far.great, { x: court.width - 24, y: court.height - 24 })
  far.b.step(0, 0, 0)
  far.b.spells.witchfire.range = 0
  for (let i = 0; i < 40; i++) far.b.step(1 / 60, 0, 0)
  for (const shard of shards(far.b)) {
    assert.ok(shard.x <= court.width - 22 && shard.y <= court.height - 22)
  }
})

// --- Step 5.5: the Candle Guard.

// The Candle Guard has just taken its posts around a warden in the middle of the court; no waves.
function posted(random = () => 0.5) {
  const b = before(3, random)
  b.schedule.splice(0)
  b.armor = MAX_ARMOR
  b.immunity = 1e9
  const events = []
  for (let i = 0; i < 6 && !b.boss; i++) events.push(...b.step(1 / 60, 0, 0))
  const ring = b.foes.filter(foe => foe.kind === 'guard')
  return { b, ring, events }
}

test('five archers of the Candle Guard take their posts in a ring around the warden and never move', () => {
  const { b, ring, events } = posted()
  assert.equal(guardRule.count, 5)
  assert.equal(ring.length, 5)
  assert.deepEqual(events.filter(event => event.type === 'boss'), [{ type: 'boss', boss: 'guard' }])
  assert.equal(events.filter(event => event.type === 'summon').length, 5)
  assert.deepEqual(ring.map(foe => foe.tier), [0, 1, 2, 3, 4])
  const centre = { ...b.player }
  for (const foe of ring) {
    assert.ok(Math.abs(Math.hypot(foe.x - centre.x, foe.y - centre.y) - guardRule.radius) < 1e-6)
    assert.equal(foe.health, foes.guard.health)
    assert.equal(foe.speed, 0)
  }
  // The first stands due north, the rest follow clockwise at equal steps.
  assert.ok(Math.abs(ring[0].x - centre.x) < 1e-6 && ring[0].y < centre.y)
  assert.ok(ring[1].x > centre.x && ring[4].x < centre.x)
  // The ring fits in the view around a warden standing at its centre.
  assert.ok(guardRule.radius < court.view.height / 2)
  const places = ring.map(foe => [foe.x, foe.y])
  for (let i = 0; i < 20 * 60; i++) b.step(1 / 60, i % 120 < 60 ? 1 : -1, 0)
  assert.deepEqual(ring.map(foe => [foe.x, foe.y]), places)

  // Near a wall the whole ring is moved inside the court.
  for (const corner of [{ x: 30, y: 30 }, { x: court.width - 30, y: court.height - 30 }]) {
    const b = before(3)
    b.schedule.splice(0)
    b.immunity = 1e9
    Object.assign(b.player, corner)
    for (let i = 0; i < 6 && !b.boss; i++) b.step(1 / 60, 0, 0)
    const ring = b.foes.filter(foe => foe.kind === 'guard')
    assert.equal(ring.length, 5)
    for (const foe of ring) {
      assert.ok(foe.x >= guardRule.margin - 1e-6 && foe.x <= court.width - guardRule.margin + 1e-6)
      assert.ok(foe.y >= guardRule.margin - 1e-6 && foe.y <= court.height - guardRule.margin + 1e-6)
    }
  }
})

test('exactly one archer is lit, the mark passes round the ring in order, and the fifth fells the boss', () => {
  const { b, ring } = posted()
  Object.assign(b.spells.witchfire, { range: 4000, damage: 1e6, cooldown: 1e9 })
  const order = []
  for (let turn = 0; turn < 5; turn++) {
    assert.equal(b.lit, ring[turn])
    assert.equal(b.foes.filter(foe => foe.kind === 'guard').length, 5 - turn)
    assert.deepEqual([b.felled, b.boons], [0, 0])
    assert.ok(Math.abs(b.bossLeft - (5 - turn) / 5) < 1e-9)
    b.timers.witchfire = 0
    b.sparks = 0
    const events = b.step(0, 0, 0)
    // The spark goes to the lit archer, wherever the nearer ones stand.
    const shot = events.find(event => event.type === 'shot')
    assert.deepEqual(shot.to, { x: ring[turn].x, y: ring[turn].y })
    assert.equal(events.filter(event => event.type === 'kill').length, 1)
    assert.equal(events.filter(event => event.type === 'felled').length, turn === 4 ? 1 : 0)
    order.push(ring[turn].tier)
  }
  assert.deepEqual(order, [0, 1, 2, 3, 4])
  assert.equal(b.lit, undefined)
  assert.equal(b.boss, undefined)
  assert.deepEqual([b.felled, b.boons, b.kills], [1, 1, 5])
  assert.equal(b.bossLeft, 0)
  assert.equal(b.embers.reduce((sum, ember) => sum + ember.value, 0), 5 * foes.guard.ember)
})

test('spells neither aim at nor wound an archer whose candle is out, and every spell reaches the lit one', () => {
  for (const spell of spellIds) {
    // Standing beside an unlit archer, far from the lit one: nothing happens to it.
    const { b, ring } = posted()
    b.spells.witchfire.range = 0
    learn(b, spell)
    Object.assign(b.spells[spell], { damage: 7, range: 90, cooldown: 0.05 })
    b.blessed[spell] = true
    const unlit = ring[2]
    Object.assign(b.player, { x: unlit.x - 40, y: unlit.y })
    const events = []
    // Pace to and fro, so seeds fall and the blade swings both ways.
    const pace = i => (Math.floor(i / 7) % 2 ? 1 : -1)
    for (let i = 0; i < 90; i++) events.push(...b.step(1 / 60, pace(i), 0))
    for (const foe of ring) assert.equal(foe.health, foe.full, spell)
    assert.deepEqual(events.filter(event => ['shot', 'kill', 'burst', 'sting', 'chain', 'bloom'].includes(event.type)), [], spell)

    // Beside the lit one the same spell wears it down, and only it.
    // The spirits circle at their range, so their hero stands that much further off.
    const lit = ring[0]
    Object.assign(b.player, { x: lit.x - (spell === 'fireflies' ? 70 : 40), y: lit.y })
    b.seeds = []
    for (let i = 0; i < 90; i++) b.step(1 / 60, pace(i), 0)
    assert.ok(lit.health < lit.full, spell)
    for (const foe of ring.slice(1)) assert.equal(foe.health, foe.full, spell)
  }
  // A blow thrown straight at an unlit archer is turned aside too.
  const { b, ring } = posted()
  b.strike(ring[3], 1e6, [], 'witchfire')
  assert.equal(ring[3].health, ring[3].full)
  assert.equal(b.foes.length, 5)
})

test('the archers shoot in turn round the ring, each bolt after its warning, down the marked line', () => {
  const { b, ring } = posted()
  b.spells.witchfire.range = 0
  b.immunity = 0
  const log = []
  const was = new Map()
  for (let i = 0; i < Math.round((guardRule.opening + 7 * guardRule.turn) * 240); i++) {
    const events = b.step(1 / 240, 0, 0)
    // An archer that has just begun to aim.
    for (const foe of ring) {
      if (foe.mode === 'aim' && was.get(foe) !== 'aim') log.push({ type: 'aim', tier: foe.tier, at: b.elapsed, dir: { ...foe.dir } })
      was.set(foe, foe.mode)
    }
    for (const event of events) {
      if (event.type !== 'arrow') continue
      const from = ring.find(foe => foe.x === event.at.x && foe.y === event.at.y)
      log.push({ type: 'bolt', tier: from.tier, at: b.elapsed, arrow: { ...b.arrows.at(-1) } })
    }
    b.armor = MAX_ARMOR
    b.immunity = 0
  }
  const aims = log.filter(entry => entry.type === 'aim')
  const bolts = log.filter(entry => entry.type === 'bolt')
  assert.deepEqual(aims.slice(0, 7).map(entry => entry.tier), [0, 1, 2, 3, 4, 0, 1])
  assert.ok(bolts.length >= 6)
  bolts.forEach((bolt, index) => {
    const aim = aims[index]
    assert.equal(bolt.tier, aim.tier)
    // The bolt follows its warning by the windup, and flies down the warned line.
    assert.ok(Math.abs(bolt.at - aim.at - guardRule.windup) < 0.02)
    const speed = Math.hypot(bolt.arrow.vx, bolt.arrow.vy)
    assert.ok(Math.abs(speed - guardRule.boltSpeed) < 1e-6)
    assert.ok(Math.abs(bolt.arrow.vx / speed - aim.dir.x) < 1e-9 && Math.abs(bolt.arrow.vy / speed - aim.dir.y) < 1e-9)
    assert.ok(Math.abs(bolt.arrow.life - guardRule.boltReach / guardRule.boltSpeed) < 0.01)
  })
  for (let i = 1; i < aims.length; i++) assert.ok(Math.abs(aims[i].at - aims[i - 1].at - guardRule.turn) < 0.02)
  // The first warning waits for the opening, so the warden has time to look around.
  assert.ok(guardRule.opening > guardRule.turn)
  // A bolt reaches across the whole ring.
  assert.ok(guardRule.boltReach > 2 * guardRule.radius)

  // A warden who stands still is struck; one who steps off the line is not.
  const still = posted()
  still.b.spells.witchfire.range = 0
  still.b.immunity = 0
  for (let i = 0; i < 6 * 60 && still.b.armor === MAX_ARMOR; i++) still.b.step(1 / 60, 0, 0)
  assert.equal(still.b.armor, MAX_ARMOR - 1)
  const moved = posted()
  moved.b.spells.witchfire.range = 0
  moved.b.immunity = 0
  let fired = 0
  for (let i = 0; i < 6 * 60 && !fired; i++) {
    const aiming = moved.ring.find(foe => foe.mode === 'aim')
    // Step across the warned line.
    const events = aiming ? moved.b.step(1 / 60, -aiming.dir.y, aiming.dir.x) : moved.b.step(1 / 60, 0, 0)
    fired += events.filter(event => event.type === 'arrow').length
  }
  for (let i = 0; i < 60; i++) {
    const aiming = moved.ring.find(foe => foe.mode === 'aim')
    moved.b.step(1 / 60, aiming ? -aiming.dir.y : 0, aiming ? aiming.dir.x : 0)
    if (moved.b.arrows.length === 0) break
  }
  assert.equal(moved.b.armor, MAX_ARMOR)
})

test('a fallen archer misses its turn, and the rest keep shooting in order', () => {
  const { b, ring } = posted()
  b.spells.witchfire.range = 0
  // Two posts stand empty.
  b.foes = b.foes.filter(foe => foe.tier !== 0 && foe.tier !== 3)
  assert.equal(b.lit, ring[1])
  const turns = []
  const was = new Map()
  for (let i = 0; i < Math.round((guardRule.opening + 6 * guardRule.turn) * 120); i++) {
    b.step(1 / 120, 0, 0)
    for (const foe of ring) {
      if (foe.mode === 'aim' && was.get(foe) !== 'aim') turns.push(foe.tier)
      was.set(foe, foe.mode)
    }
  }
  assert.deepEqual(turns.slice(0, 6), [1, 2, 4, 1, 2, 4])
  // With the court empty of them, nothing more is loosed.
  b.foes = []
  b.arrows = []
  for (let i = 0; i < 300; i++) assert.deepEqual(b.step(1 / 60, 0, 0), [])
  assert.deepEqual(b.arrows, [])
})

test('the health shown for the Candle Guard is what is left of all five', () => {
  const { b, ring } = posted()
  assert.equal(b.bossLeft, 1)
  ring[0].health = ring[0].full / 2
  assert.ok(Math.abs(b.bossLeft - 0.9) < 1e-9)
  ring[1].health = -3
  assert.ok(Math.abs(b.bossLeft - 0.7) < 1e-9)
})

test('an archer aiming at a warden standing on its post looses a bolt that goes nowhere, not astray', () => {
  const { b, ring } = posted()
  b.spells.witchfire.range = 0
  Object.assign(b.player, { x: ring[0].x, y: ring[0].y })
  for (let i = 0; i < 300 && ring[0].mode !== 'aim'; i++) b.step(1 / 60, 0, 0)
  assert.deepEqual(ring[0].dir, { x: 0, y: 0 })
  for (let i = 0; i < 60 && !b.arrows.length; i++) b.step(1 / 60, 0, 0)
  for (const arrow of b.arrows) assert.ok(Number.isFinite(arrow.x) && Number.isFinite(arrow.vx))
})
