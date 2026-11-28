import Phaser from 'phaser'
import { Battle, makeFoe, MAX_ARMOR, xpGoal } from './battle'
import type { Arrow, BattleEvent, Foe, Phase, Point, Shot } from './battle'
import {
  archerVolley, boarCharge, court, bossIds, difficulties, duelRule, foes, guardRule, warderRule, heroes, heroIds, loadout, oil, relicRule,
} from './content'
import type { BossId, FoeKind, HeroId, RelicId, SpellId } from './content'
import {
  altarSpot, candleSpots, floorTexture, glowTexture,
} from './art'
import { messages, readLanguage, saveLanguage } from './i18n'
import type { Language } from './i18n'
import { load, settle, store } from './progress'
import type { BestId } from './progress'
import { report } from './report'
import { Sound } from './sound'
import type { Cue } from './sound'
import { tipIds, Tutor } from './tutor'
import type { Reward } from './progress'
import './style.css'
import altarPicture from './sprites/altar.webp'
import archerPicture from './sprites/archer.webp'
import boarPicture from './sprites/boar.webp'
import briarlingPicture from './sprites/briarling.webp'
import candlesPicture from './sprites/candles.webp'
import duchessPicture from './sprites/duchess.webp'
import floorTilePicture from './sprites/floor-tile.webp'
import gatePicture from './sprites/gate.webp'
import gravePicture from './sprites/grave.webp'
import hedgeTopPicture from './sprites/hedge-top.webp'
import hedgePicture from './sprites/hedge.webp'
import rosePicture from './sprites/rose.webp'
import duelistPicture from './sprites/duelist.webp'
import emberPicture from './sprites/ember.webp'
import guardPicture from './sprites/guard.webp'
import knightPicture from './sprites/knight.webp'
import markedPicture from './sprites/marked.webp'
import massPicture from './sprites/mass.webp'
import mothPicture from './sprites/moth.webp'
import oilPicture from './sprites/oil.webp'
import pillarRubblePicture from './sprites/pillar-rubble.webp'
import pillarPicture from './sprites/pillar.webp'
import portalPicture from './sprites/portal.webp'
import reliquaryPicture from './sprites/reliquary.webp'
import retinuePicture from './sprites/retinue.webp'
import ringerPicture from './sprites/ringer.webp'
import sentinelPicture from './sprites/sentinel.webp'
import wallPicture from './sprites/wall.webp'
import wardenPicture from './sprites/warden.webp'

// Heroes are painted pictures, seen from above and a little from the side.
// They stand upright and turn by mirroring. `scale` shrinks the picture to its
// size in the court, `feet` is where it touches the ground and `hold` is the
// thing in the leading hand, where spells leave from; `lamp` makes it glow.
type Look = { url: string; scale: number; feet: [number, number]; hold: [number, number]; lamp?: boolean }
const looks: Record<HeroId, Look> = {
  warden: { url: wardenPicture, scale: 0.5, feet: [0.6, 0.9], hold: [0.91, 0.5], lamp: true },
  duelist: { url: duelistPicture, scale: 0.5, feet: [0.4, 0.88], hold: [0.97, 0.62] },
  ringer: { url: ringerPicture, scale: 0.5, feet: [0.56, 0.87], hold: [0.89, 0.52] },
}
// Foes are painted pictures too: they stand upright and turn by mirroring.
// `feet` is where the picture touches the ground, `drop` pixels below the
// middle of the foe's body (half its reach unless given). A walking foe hops
// `hop` pixels once every `step` pixels of its way and rocks by `rock` radians.
// One with `flies` hovers that many pixels above the ground, one that `rolls`
// spins about its middle, and a `still` one never turns. `mark` is a spot on
// the picture the scene lights: a lantern, a candle wick. `bow` is where an
// archer's arrow leaves the picture. A `heavy` foe raises dust of that size
// with every step.
type Pose = {
  kind: FoeKind; x: number; y: number; rotation: number; scaleX: number; scaleY: number
  originX: number; originY: number; flipX: boolean; depth: number; reach: number
}
type FoeLook = {
  url: string; scale: number; feet: [number, number]; step: number; hop: number; rock: number
  drop?: number; flies?: number; rolls?: boolean; still?: boolean; mark?: [number, number]; bow?: [number, number]; heavy?: number
}
const foeLooks: Record<FoeKind, FoeLook> = {
  briarling: { url: briarlingPicture, scale: 0.5, feet: [0.5, 0.9], step: 12, hop: 1, rock: 0.07 },
  marked: { url: markedPicture, scale: 0.5, feet: [0.5, 0.9], step: 14, hop: 1, rock: 0.06, mark: [0.43, 0.14] },
  boar: { url: boarPicture, scale: 0.5, feet: [0.45, 0.93], step: 26, hop: 1.5, rock: 0.04 },
  archer: { url: archerPicture, scale: 0.5, feet: [0.3, 0.9], step: 34, hop: 1.5, rock: 0.03, bow: [0.92, 0.38] },
  knight: { url: knightPicture, scale: 0.5, feet: [0.36, 0.92], step: 30, hop: 1.5, rock: 0.04, heavy: 1.3 },
  moth: { url: mothPicture, scale: 0.5, feet: [0.5, 0.5], step: 0, hop: 0, rock: 0, flies: 22 },
  mass: { url: massPicture, scale: 0.5, feet: [0.5, 0.5], step: 0, hop: 0, rock: 0, rolls: true },
  sentinel: { url: sentinelPicture, scale: 0.5, feet: [0.5, 0.89], step: 40, hop: 2, rock: 0.03, mark: [0.93, 0.57] },
  retinue: { url: retinuePicture, scale: 0.62, feet: [0.44, 0.89], step: 44, hop: 2.5, rock: 0.03, heavy: 2 },
  guard: { url: guardPicture, scale: 0.62, feet: [0.46, 0.86], step: 0, hop: 0, rock: 0, mark: [0.18, 0.04], bow: [0.77, 0.42] },
  duchess: { url: duchessPicture, scale: 0.5, feet: [0.5, 0.93], step: 0, hop: 0, rock: 0, drop: 44, still: true },
  portal: { url: portalPicture, scale: 0.5, feet: [0.5, 0.95], step: 0, hop: 0, rock: 0, drop: 30, still: true, mark: [0.5, 0.52] },
}
// The Sleepless Warder shows which life it is on: its lantern burns from cold
// blue through violet to red, larger each time, and it strides harder.
const warderFire = [
  { color: 0x8fc8ff, core: 0xe6f4ff },
  { color: 0xb9a2ff, core: 0xf1e9ff },
  { color: 0xff7461, core: 0xffe6d8 },
]
// An arrow leaves the bow, which is not where the archer's body is: it is
// drawn off its true path by that much at first and eases onto it within
// `join` pixels of flight, and the aiming line bends the same way. The archer
// jolts back for `kick` seconds after loosing.
const loose = { join: 170, kick: 0.16 }
const astray = (flown: number) => Math.max(0, 1 - flown / loose.join) ** 2
// A struck foe flares bright for `flash` seconds, is knocked `jolt` pixels
// away from the hero and throws sparks. A banished one collapses into the
// ground over `fall` seconds (longer for the great ones) and bursts into
// splinters of its own colour.
const blow = { flash: 0.11, jolt: 3, fall: 0.32 }
const splinters: Record<FoeKind, number> = {
  briarling: 0xbe8265, marked: 0x9a5468, boar: 0x8a6252, archer: 0xa9a3bd, knight: 0xb1acb4, moth: 0xf6ecd6,
  mass: 0xa86a60, sentinel: 0x7f9bb0, retinue: 0xb1acb4, guard: 0xa8845a, duchess: 0x8d6280, portal: 0xd877e6,
}
// What stands lower on the screen is nearer and is drawn over what stands higher.
const nearness = (y: number) => 1 + y / 100000
// A witchfire spark lives `life` seconds: it flies for the first `flight` part
// of them and bursts on the foe for the rest.
const bolt = { life: 0.22, flight: 0.55 }
// The ground under a hero lies this far below the middle of their body.
const footing = 10
// Where the broken walls and the heaps of fallen columns lie: x, y, mirrored.
const ruins = {
  walls: [[215, 475, false], [1480, 165, true], [560, 990, false], [1850, 470, true]],
  rubble: [[330, 610, false], [1590, 215, true], [430, 945, true], [1800, 580, false]],
} as const
// A hero is one still picture, so the whole of it moves to show a run:
// it hops once every `step` pixels by `hop` pixels, stretching by `stretch`,
// leans `lean` radians the way it goes and rocks by `rock` from foot to foot.
// Standing, it breathes. Each footfall raises dust that hangs for `dust` seconds.
const stride = { step: 40, hop: 2, stretch: 0.03, lean: 0.05, rock: 0.035, breath: 0.015, dust: 0.4 }

const panel = document.querySelector<HTMLElement>('#panel')!
const title = document.querySelector<HTMLElement>('#title')!
const message = document.querySelector<HTMLElement>('#message')!
const label = document.querySelector<HTMLElement>('#panel-label')!
const status = document.querySelector<HTMLElement>('#status')!
const action = document.querySelector<HTMLButtonElement>('#action')!
const pause = document.querySelector<HTMLButtonElement>('#pause')!
const armor = document.querySelector<HTMLElement>('#armor')!
const clock = document.querySelector<HTMLElement>('#clock')!
const kills = document.querySelector<HTMLElement>('#kills')!
const level = document.querySelector<HTMLElement>('#level')!
const xp = document.querySelector<HTMLElement>('#xp')!
const xpFill = xp.querySelector<HTMLElement>('i')!
const cards = document.querySelector<HTMLElement>('#cards')!
const cardsTitle = document.querySelector<HTMLElement>('#cards-title')!
const choices = document.querySelector<HTMLElement>('#choices')!
const slots = document.querySelector<HTMLElement>('#slots')!
const sector = document.querySelector<HTMLElement>('#sector')!
const clockLabel = document.querySelector<HTMLElement>('#clock-label')!
const heroList = document.querySelector<HTMLElement>('#heroes')!
const heroName = document.querySelector<HTMLElement>('#hero-name')!
const relicList = document.querySelector<HTMLElement>('#relics')!
const hint = document.querySelector<HTMLElement>('#hint')!
const levelList = document.querySelector<HTMLElement>('#levels')!
const recordLine = document.querySelector<HTMLElement>('#record')!
const variantRow = document.querySelector<HTMLElement>('#variant')!
const variantBox = document.querySelector<HTMLInputElement>('#variant-box')!
const variantText = document.querySelector<HTMLElement>('#variant-text')!
const volume = document.querySelector<HTMLInputElement>('#volume')!
const arena = document.querySelector<HTMLElement>('#arena')!
const cardsLabel = document.querySelector<HTMLElement>('#cards-label')!
const cardsMessage = document.querySelector<HTMLElement>('#cards-message')!
const stats = document.querySelector<HTMLElement>('#stats')!
const statsTitle = document.querySelector<HTMLElement>('#stats-title')!
const statsTabs = document.querySelector<HTMLElement>('#stats-tabs')!
const statsBody = document.querySelector<HTMLElement>('#stats-body')!
const statTabs = ['summary', 'damage', 'bosses', 'wounds'] as const
const directions = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

let language = readLanguage()
const languageButtons = {
  en: document.querySelector<HTMLButtonElement>('#en')!,
  ru: document.querySelector<HTMLButtonElement>('#ru')!,
}

function localizePage() {
  document.documentElement.lang = language
  const copy = messages[language]
  for (const [key, value] of Object.entries(copy)) {
    if (typeof value !== 'string') continue
    document.querySelectorAll(`[data-copy="${key}"]`).forEach(node => { node.textContent = value })
    document.querySelectorAll(`[data-label="${key}"]`).forEach(node => { node.setAttribute('aria-label', value) })
  }
  for (const [code, button] of Object.entries(languageButtons)) {
    button.setAttribute('aria-pressed', String(code === language))
  }
}

localizePage()
const initial = messages[language]
status.textContent = initial.status.ready
label.textContent = initial.ready.label
title.textContent = initial.ready.title
message.textContent = initial.ready.message
action.textContent = initial.loading
armor.setAttribute('aria-label', initial.armorValue(MAX_ARMOR, MAX_ARMOR))
xp.setAttribute('aria-label', initial.xpValue(0, xpGoal(1)))

function timeText(seconds: number) {
  return (
    Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    (seconds % 60).toString().padStart(2, '0')
  )
}

class Arena extends Phaser.Scene {
  // The hero picked for the next run; a finished run keeps its own on the result screen.
  private hero: HeroId = 'warden'
  // What the player keeps between runs, the difficulty and starting relic
  // picked for the next run, and what the last finished run earned.
  private progress = load()
  private difficulty = this.progress.difficulty
  private variant = false
  private rewards: Reward[] = []
  // The player's own bests the last run has beaten, and the open section of its numbers.
  private bests: BestId[] = []
  private statTab: (typeof statTabs)[number] = 'summary'
  // Sound effects, the first-run tips, and what the scene watches to cue them:
  // how far the hero has walked, where they stood last frame, how many dangers
  // were marked, and the health of each foe a frame ago.
  private sfx = new Sound()
  private tutor = new Tutor(this.progress.tips)
  private walked = 0
  private stood = { x: 0, y: 0 }
  private marked = 0
  private healthBefore = new WeakMap<Foe, number>()
  private struckAt = new WeakMap<Foe, number>()
  // How each foe stood when last drawn, so that one that is gone can be shown
  // falling where it was; the fallen still collapsing; and the spare pictures
  // that draw them and the bright flare over a struck foe.
  private poses = new Map<Foe, Pose>()
  private fallen: (Pose & { life: number; span: number })[] = []
  private husks: Phaser.GameObjects.Image[] = []
  private flares: Phaser.GameObjects.Image[] = []
  // When each archer last loosed, and how far from its true path each arrow began.
  private loosedAt = new WeakMap<Foe, number>()
  private nocked = new WeakMap<Arrow, Point>()
  private settled?: Battle
  private battle = new Battle()
  private lastHero = ''
  private keys = new Set<string>()
  private warden!: Phaser.GameObjects.Image
  // The shadow the hero casts on the floor.
  private shade!: Phaser.GameObjects.Ellipse
  // The four columns of the chapel that can still be hidden behind.
  private columns: Phaser.GameObjects.Image[] = []
  // The glow of a lamp the hero carries, and where their leading hand is.
  private lamp!: Phaser.GameObjects.Image
  private hand = { x: 0, y: 0 }
  // The walk of the hero: the ground covered, how fully they are in
  // stride (0 standing, 1 running), where and when they were last drawn, and
  // the dust their steps have raised.
  private gait = { walked: 0, pace: 0, x: 0, y: 0, at: 0 }
  private dust: { x: number; y: number; life: number; size?: number }[] = []
  // When each boar last kicked up dust, and what it was doing when last drawn.
  private kicked = new WeakMap<Foe, number>()
  // The count of steps each heavy foe had taken when last drawn.
  private stepped = new WeakMap<Foe, number>()
  // When each gate of the Duchess came out of the ground.
  private sprouted = new WeakMap<Foe, number>()
  private doing = new WeakMap<Foe, Foe['mode']>()
  private foes: Phaser.GameObjects.Image[] = []
  private embers: Phaser.GameObjects.Image[] = []
  private oils: Phaser.GameObjects.Image[] = []
  private chests: Phaser.GameObjects.Image[] = []
  private warnings!: Phaser.GameObjects.Graphics
  private effects!: Phaser.GameObjects.Graphics
  // Glows of spells: what is drawn here brightens whatever lies under it.
  private shine!: Phaser.GameObjects.Graphics
  // Witchfire sparks still in flight or bursting, and the last foe shot or swung at.
  private bolts: { shot: Shot; life: number }[] = []
  private target?: Shot
  // For how long the hero still faces the foe they have just shot at.
  private aiming = 0
  // Short-lived pictures of pickups, blade swings and bell strokes.
  private pictures: { event: BattleEvent; life: number; span: number }[] = []
  private lastPhase?: Phase
  private lastArmor = -1
  private lastGrowth = ''
  private lastSlots = ''
  private lastPlace = ''

  preload() {
    for (const id of heroIds) this.load.image(id, looks[id].url)
    this.load.image('floor-tile', floorTilePicture)
    this.load.image('altar', altarPicture)
    this.load.image('candles', candlesPicture)
    this.load.image('gate', gatePicture)
    this.load.image('grave', gravePicture)
    this.load.image('hedge', hedgePicture)
    this.load.image('pillar', pillarPicture)
    this.load.image('pillar-rubble', pillarRubblePicture)
    this.load.image('wall', wallPicture)
    this.load.image('ember', emberPicture)
    this.load.image('oil', oilPicture)
    this.load.image('reliquary', reliquaryPicture)
    this.load.image('rose', rosePicture)
    this.load.image('hedge-top', hedgeTopPicture)
    for (const [kind, look] of Object.entries(foeLooks)) this.load.image(kind, look.url)
  }

  create() {
    const picture = (key: string) => this.textures.get(key).getSourceImage() as HTMLImageElement
    this.textures.addCanvas('floor', floorTexture({
      tile: picture('floor-tile'), rose: picture('rose'), hedgeTop: picture('hedge-top'), hedge: picture('hedge'), gate: picture('gate'),
    }))
    this.textures.addCanvas('glow', glowTexture())
    // The running scene, for browser tests and for poking at it from the console.
    Object.assign(window, { arena: this })
    this.add.image(0, 0, 'floor').setOrigin(0)
    this.cameras.main.setBounds(0, 0, court.width, court.height)
    // What is left standing of the chapel. Its paved round is kept clear:
    // only the four columns the duel is fought among stand on it. The heaps
    // of fallen columns and the pieces of its wall lie along the edges of
    // the court, out of the way of the fight. Each is drawn in front of
    // whatever stands higher up the screen than its foot.
    for (const [x, y, flip] of ruins.rubble) {
      this.add.ellipse(x, y + 6, 62, 22, 0x0b0910, 0.35).setDepth(0.6)
      this.add.image(x, y, 'pillar-rubble').setScale(0.42).setOrigin(0.47, 0.6).setFlipX(flip).setDepth(nearness(y - 6))
    }
    for (const [x, y, flip] of ruins.walls) {
      this.add.ellipse(x, y + 2, 112, 18, 0x0b0910, 0.4).setDepth(0.6)
      this.add.image(x, y, 'wall').setScale(0.5).setOrigin(0.5, 0.86).setFlipX(flip).setDepth(nearness(y))
    }
    this.columns = duelRule.pillars.map(spot => this.add.image(spot.x, spot.y, 'pillar'))
    // The altar where the last lantern was lit, the Gardener's grave at the
    // end of its path, and candles along the edge of the court.
    this.add.ellipse(altarSpot.x + 2, altarSpot.y + 4, 84, 26, 0x0b0910, 0.4).setDepth(0.6)
    this.add.image(altarSpot.x, altarSpot.y, 'altar').setScale(0.5).setOrigin(0.5, 0.8).setDepth(nearness(altarSpot.y))
    this.add.image(altarSpot.x - 1, altarSpot.y - 50, 'glow').setScale(0.55).setDepth(nearness(altarSpot.y) + 0.00001).setBlendMode(Phaser.BlendModes.ADD)
    this.add.image(court.grave.x, court.grave.y, 'grave').setScale(0.4).setOrigin(0.5, 0.74).setDepth(nearness(court.grave.y))
    for (const spot of candleSpots) {
      this.add.image(spot.x, spot.y, 'candles').setScale(0.5).setOrigin(0.5, 0.72).setDepth(nearness(spot.y))
    }
    this.shade = this.add.ellipse(0, 0, 40, 14, 0x0b0910, 0.42).setDepth(0.9)
    this.warden = this.add.image(0, 0, 'warden').setDepth(2)
    this.lamp = this.add.image(0, 0, 'glow').setDepth(2.1).setBlendMode(Phaser.BlendModes.ADD)
    this.effects = this.add.graphics().setDepth(3)
    this.shine = this.add.graphics().setDepth(3.1).setBlendMode(Phaser.BlendModes.ADD)
    this.warnings = this.add.graphics().setDepth(0.7)
    this.battle = this.titleScreen()

    const selectLanguage = (next: Language) => {
      language = next
      saveLanguage(next)
      localizePage()
      this.lastArmor = -1
      this.lastGrowth = ''
      this.lastSlots = ''
      this.lastPlace = ''
      this.lastHero = ''
      this.renderBattle()
      this.showPhase()
    }
    languageButtons.en.onclick = () => selectLanguage('en')
    languageButtons.ru.onclick = () => selectLanguage('ru')

    this.sfx.volume = this.progress.volume
    volume.value = String(Math.round(this.progress.volume * 100))
    volume.oninput = () => {
      this.sfx.volume = Number(volume.value) / 100
      this.progress = { ...this.progress, volume: this.sfx.volume }
      store(this.progress)
      this.sfx.unlock()
      this.sfx.play('pick')
    }
    action.onclick = () => {
      this.sfx.unlock()
      if (this.battle.phase === 'paused') {
        this.battle.phase = 'playing'
      } else {
        this.battle = this.newRun()
        this.battle.phase = 'playing'
        this.tutor = new Tutor(this.progress.tips)
        this.walked = 0
        this.stood = { ...this.battle.player }
        this.marked = 0
        this.bolts = []
        this.fallen = []
        this.poses.clear()
        this.target = undefined
        this.pictures = []
      }
      this.keys.clear()
      action.blur()
      this.renderBattle()
    }
    pause.onclick = () => this.pauseRun()
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.pauseRun)
    document.addEventListener('visibilitychange', this.onVisibility)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', this.keyDown)
      window.removeEventListener('keyup', this.keyUp)
      window.removeEventListener('blur', this.pauseRun)
      document.removeEventListener('visibilitychange', this.onVisibility)
    })
    this.renderBattle()
    action.disabled = false
  }

  // Three still briarlings pose beside the chosen hero on the title screen.
  private newRun() {
    const geared = this.variant && this.progress.variants.includes(this.hero)
    return new Battle(undefined, this.hero, this.difficulty, geared)
  }

  private titleScreen() {
    const battle = this.newRun()
    const { x, y } = battle.player
    battle.foes = [[131, -106], [190, -56], [88, 104]].map(([dx, dy]) =>
      makeFoe('briarling', x + dx, y + dy, 0, 1),
    )
    return battle
  }

  // A choice for the next run: the title screen shows it at once, a result
  // screen keeps showing the run that has just ended.
  private choose(change: () => void) {
    change()
    if (this.battle.phase === 'ready') this.battle = this.titleScreen()
    this.lastHero = ''
    this.renderBattle()
  }

  // The pickers show wherever a new run can start: the title and both result screens.
  private showHeroes() {
    const copy = messages[language]
    const saved = this.progress
    levelList.replaceChildren(
      ...difficulties.map((_, index) => {
        const button = document.createElement('button')
        const open = index < saved.difficulty
        button.type = 'button'
        button.setAttribute('role', 'radio')
        button.setAttribute('aria-checked', String(index + 1 === this.difficulty))
        button.disabled = !open
        button.textContent = copy.difficulties[index].name
        if (!open) button.title = copy.lockedDifficulty(copy.difficulties[index - 1].name)
        button.onclick = () => this.choose(() => { this.difficulty = index + 1 })
        return button
      }),
    )
    const record = saved.records[this.difficulty - 1]
    recordLine.textContent = [
      copy.difficulties[this.difficulty - 1].about,
      record.best === null ? copy.noRecord : copy.recordLine(timeText(Math.floor(record.best)), record.wins),
      ...(saved.difficulty < difficulties.length
        ? [copy.lockedDifficulty(copy.difficulties[saved.difficulty - 1].name)]
        : []),
    ].join(' ')
    heroList.replaceChildren(
      ...heroIds.map(id => {
        const button = document.createElement('button')
        const name = document.createElement('b')
        const spell = document.createElement('em')
        const gift = document.createElement('span')
        const { opens } = heroes[id]
        const open = saved.heroes.includes(id)
        button.type = 'button'
        button.setAttribute('role', 'radio')
        button.setAttribute('aria-checked', String(id === this.hero))
        button.disabled = !open
        name.textContent = copy.heroes[id].name
        spell.append(icon(heroes[id].spell), copy.spells[heroes[id].spell].name)
        gift.textContent = open ? copy.heroes[id].gift : copy.lock(opens)
        button.append(name, spell, gift)
        button.onclick = () => this.choose(() => { this.hero = id })
        return button
      }),
    )
    const relic = copy.relics[heroes[this.hero].variant].name
    const earned = saved.variants.includes(this.hero)
    variantBox.disabled = !earned
    variantBox.checked = earned && this.variant
    variantText.textContent = earned ? copy.variantLabel(relic) : copy.variantLocked(relic)
    variantBox.onchange = () => this.choose(() => { this.variant = variantBox.checked })
  }

  // Adds a finished run to the save, once, and remembers what it earned.
  private settle() {
    const b = this.battle
    if (this.settled === b) return
    this.settled = b
    const { progress, rewards, bests } = settle(this.progress, {
      hero: b.hero,
      difficulty: b.difficulty,
      won: b.phase === 'won',
      time: b.elapsed,
      kills: b.kills,
      felled: b.felled,
      damage: report(b).damage,
    })
    this.progress = progress
    this.rewards = rewards
    this.bests = bests
    this.statTab = 'summary'
    store(progress)
    this.lastHero = ''
  }

  // A wound shows three ways at once, so it is never missed: the camera
  // shakes, the frame of the arena flashes red, and a low tone plays.
  private wounded() {
    this.sfx.play('hurt')
    this.cameras.main.shake(140, 0.006)
    arena.classList.add('hurt')
    setTimeout(() => arena.classList.remove('hurt'), 180)
  }

  private pauseRun = () => {
    if (this.battle.phase !== 'playing') return
    this.keys.clear()
    this.battle.phase = 'paused'
    this.renderBattle()
  }

  private onVisibility = () => {
    if (document.hidden) this.pauseRun()
  }

  private keyDown = (event: KeyboardEvent) => {
    if (directions.has(event.code) && this.battle.phase === 'playing') {
      event.preventDefault()
      this.keys.add(event.code)
    } else if (this.battle.phase === 'choosing' && /^Digit[1-9]$/.test(event.code)) {
      if (!event.repeat) this.pick(Number(event.code.slice(5)) - 1)
    } else if (event.code === 'Escape' && !event.repeat) {
      if (this.battle.phase === 'paused') action.click()
      else this.pauseRun()
    }
  }

  private keyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code)
  }

  update(_time: number, delta: number) {
    if (this.battle.phase !== 'playing') return
    const held = (a: string, b: string) =>
      Number(this.keys.has(a) || this.keys.has(b))
    let remaining = Math.min(delta / 1000, 0.1)
    const dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const dy = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
    while (remaining > 0 && this.battle.phase === 'playing') {
      const dt = Math.min(remaining, 1 / 60)
      for (const bolt of this.bolts) bolt.life -= dt
      this.aiming -= dt
      for (const effect of this.pictures) effect.life -= dt
      for (const husk of this.fallen) husk.life -= dt
      const armor = this.battle.armor
      for (const event of this.battle.step(dt, dx, dy)) {
        if (event.type === 'shot') {
          this.bolts.push({ shot: event, life: bolt.life })
          this.target = event
          this.aiming = 0.3
        }
        // The hero turns to where the blade swings, as to a foe they shoot.
        if (event.type === 'slash') {
          const { at, facing } = event
          this.target = { from: at, to: { x: at.x + Math.cos(facing), y: at.y + Math.sin(facing) } }
          this.aiming = 0.3
        }
        const cue = ({
          shot: 'shot', kill: 'kill', pickup: 'pickup', level: 'level', heal: 'heal', open: 'chest',
          slash: 'slash', toll: 'toll', burst: 'burst', arrow: 'arrow', duel: 'bell', volley: 'arrow', erupt: 'burst',
          boss: 'bell', felled: 'chest', summon: 'rise', absorb: 'rise', fall: 'crown', rise: 'rise', split: 'burst', storm: 'lash', portal: 'rise', block: 'kill', crumble: 'burst', phase: 'lash',
        } as Partial<Record<BattleEvent['type'], Cue>>)[event.type]
        if (cue) this.sfx.play(cue)
        const span = {
          kill: 0.3, level: 0.6, pickup: 0.25, heal: 0.45, open: 0.5, mend: 0.45, erupt: 0.35, phase: 0.9, bloom: 0.3, summon: 0.5, felled: 0.8, block: 0.25, crumble: 0.6, portal: 0.6, absorb: 0.35, fall: 0.6, rise: 0.7, split: 0.45, slash: 0.24, toll: 0.45, lash: 0.24, chain: 0.2, burst: 0.4, sting: 0.22,
        }[event.type as string]
        if (span) this.pictures.push({ event, life: span, span })
      }
      if (this.battle.armor < armor) this.wounded()
      remaining -= dt
    }
    this.pictures = this.pictures.filter(effect => effect.life > 0)
    this.fallen = this.fallen.filter(husk => husk.life > 0)
    this.bolts = this.bolts.filter(bolt => bolt.life > 0)
    const b = this.battle
    // A newly marked lane, aimed line, patch or storm gets a warning tone.
    const marked =
      b.foes.filter(foe => foe.mode === 'windup' || foe.mode === 'aim').length +
      Number(b.stage === 'duel' && b.volley.warned) + Number(b.storm.stage === 'warn') +
      b.patches.filter(spot => spot.warn > 0).length
    if (marked > this.marked) this.sfx.play('warn')
    this.marked = marked
    if (b.phase === 'won') this.sfx.play('win')
    if (b.phase === 'lost') this.sfx.play('lose')
    const step = Math.hypot(b.player.x - this.stood.x, b.player.y - this.stood.y)
    // A long jump is the walk through the gate, not a step.
    if (step < 40) this.walked += step
    this.stood = { ...b.player }
    this.renderBattle()
  }

  private renderBattle() {
    const b = this.battle
    // When the Duchess comes, the clock gives way to her health.
    const place = b.stage + b.duelPhase + language
    if (this.lastPlace !== place) {
      const copy = messages[language]
      sector.textContent = copy.sector
      this.lastPlace = place
      this.lastPhase = undefined
    }
    const view = b.camera()
    this.cameras.main.setScroll(view.x, view.y)
    if (b.phase === 'won' || b.phase === 'lost') this.settle()
    const shown = b.hero + this.hero + this.difficulty + this.variant + language
    if (this.lastHero !== shown) {
      this.warden.setTexture(b.hero)
      heroName.textContent = messages[language].heroes[b.hero].name
      this.showHeroes()
      this.lastHero = shown
    }
    const look = looks[b.hero]
    // The hero looks where they walk, and for a moment at a foe they shoot.
    // Walking or aiming straight up or down keeps the side last shown.
    const shot = this.aiming > 0 ? this.target : undefined
    const turn = shot ? shot.to.x - shot.from.x : Math.cos(b.facing)
    if (Math.abs(turn) > 0.2) this.warden.setFlipX(turn < 0)
    const gait = this.gait
    // A new run starts the clock again; a paused one does not move it at all.
    if (b.elapsed < gait.at) {
      Object.assign(gait, { walked: 0, pace: 0, x: b.player.x, y: b.player.y, at: b.elapsed })
      this.dust = []
    }
    const dt = Math.min(0.1, b.elapsed - gait.at)
    if (dt > 0) {
      const moved = Math.hypot(b.player.x - gait.x, b.player.y - gait.y)
      const walking = moved > 0.01 && moved < 30
      const steps = Math.floor(gait.walked / stride.step)
      if (walking) gait.walked += moved
      if (Math.floor(gait.walked / stride.step) > steps) {
        this.dust.push({
          x: b.player.x - Math.cos(b.facing) * 8,
          y: b.player.y + footing - Math.sin(b.facing) * 4,
          life: stride.dust,
        })
      }
      gait.pace += ((walking ? 1 : 0) - gait.pace) * Math.min(1, dt * 12)
      Object.assign(gait, { x: b.player.x, y: b.player.y, at: b.elapsed })
      for (const puff of this.dust) puff.life -= dt
      this.dust = this.dust.filter(puff => puff.life > 0)
    }
    // One swing of the body is one step; it changes side with each foot.
    const swing = Math.sin((gait.walked / stride.step) * Math.PI) * gait.pace
    const hop = Math.abs(swing)
    const breath = Math.sin(b.elapsed * 2.4) * (1 - gait.pace) * stride.breath
    const [x, y] = look.feet
    this.warden
      .setPosition(b.player.x, b.player.y + footing - hop * stride.hop)
      .setRotation(Math.cos(b.facing) * gait.pace * stride.lean + swing * stride.rock)
      .setScale(
        look.scale * (1 - hop * stride.stretch * 0.6 - breath * 0.5),
        look.scale * (1 + hop * stride.stretch + breath),
      )
      .setOrigin(this.warden.flipX ? 1 - x : x, y)
    this.shade.setScale(1 - hop * 0.18).setPosition(b.player.x, b.player.y + footing)
    // The held thing is part of the picture and leans and hops with it.
    const { flipX, displayWidth, displayHeight, originX, originY, rotation } = this.warden
    const [holdX, holdY] = look.hold
    const dx = ((flipX ? 1 - holdX : holdX) - originX) * displayWidth
    const dy = (holdY - originY) * displayHeight
    this.hand = {
      x: this.warden.x + dx * Math.cos(rotation) - dy * Math.sin(rotation),
      y: this.warden.y + dx * Math.sin(rotation) + dy * Math.cos(rotation),
    }
    // The flame wavers a little, and stands still while the run is paused.
    const flicker = 0.5 * Math.sin(b.elapsed * 9) + 0.5 * Math.sin(b.elapsed * 23)
    this.lamp
      .setVisible(!!look.lamp)
      .setPosition(this.hand.x, this.hand.y)
      .setAlpha(0.8 + 0.12 * flicker)
      .setScale(1 + 0.04 * flicker)
    this.warden
      .setAlpha(b.immunity > 0 && Math.floor(b.immunity * 12) % 2 ? 0.45 : 1)
      .setDepth(nearness(b.player.y + footing))
    while (this.foes.length < b.foes.length) {
      this.foes.push(this.add.image(0, 0, 'briarling').setDepth(1))
    }
    // Marked lanes: where a boar is about to run and where an archer aims.
    const w = this.warnings.clear()
    const g = this.effects.clear()
    const l = this.shine.clear()
    for (const puff of this.dust) {
      const fade = puff.life / stride.dust
      w.fillStyle(0xb9ad9c, 0.24 * fade)
      w.fillCircle(puff.x, puff.y - (1 - fade) * 4, (2 + (1 - fade) * 5) * (puff.size ?? 1))
    }
    // Health bars and flames on the foes' pictures, drawn later over everything that stands.
    const bars: { x: number; y: number; span: number; left: number; color: number; pips: number[] }[] = []
    const flames: { x: number; y: number; size: number; color: number; core: number }[] = []
    const glints: { x: number; y: number; size: number; light: number; color: number }[] = []
    const sparks: { x: number; y: number; size: number }[] = []
    const splints: { x: number; y: number; size: number; color: number }[] = []
    // Where each archer's bow is now.
    const bows = new Map<Foe, Point>()
    // A foe that is gone with no health left was banished: it falls where it stood.
    const standing = new Set(b.foes)
    for (const [foe, pose] of this.poses) {
      if (standing.has(foe)) continue
      this.poses.delete(foe)
      if (foe.health > 0) continue
      const span = blow.fall * (1 + pose.reach / 40)
      this.fallen.push({ ...pose, life: span, span })
    }
    // A bright copy of a picture laid over it, as many as this frame needs.
    let flared = 0
    const flare = (pose: Pose, light: number) => {
      const copy = this.flares[flared] ??= this.add.image(0, 0, pose.kind).setBlendMode(Phaser.BlendModes.ADD)
      flared++
      copy
        .setTexture(pose.kind)
        .setVisible(true)
        .setPosition(pose.x, pose.y)
        .setRotation(pose.rotation)
        .setScale(pose.scaleX, pose.scaleY)
        .setOrigin(pose.originX, pose.originY)
        .setFlipX(pose.flipX)
        .setDepth(pose.depth + 0.000001)
        .setAlpha(light)
    }
    this.foes.forEach((image, index) => {
      const foe = b.foes[index]
      image.setVisible(!!foe)
      if (!foe) return
      if (image.texture.key !== foe.kind) image.setTexture(foe.kind)
      // A struck foe blinks pale for a moment.
      const before = this.healthBefore.get(foe)
      if (before !== undefined && foe.health < before) this.struckAt.set(foe, b.elapsed)
      this.healthBefore.set(foe, foe.health)
      const since = b.elapsed - (this.struckAt.get(foe) ?? -1)
      const struck = since >= 0 && since < blow.flash ? 1 - since / blow.flash : 0
      const locked = foe.mode !== 'chase' && foe.mode !== 'rest'
      const pawing = foe.mode === 'windup' ? Math.sin(b.elapsed * 70) * 2 : 0
      const grown = foes[foe.kind].reach ? b.reach(foe) / foes[foe.kind].reach : 1
      const look = foeLooks[foe.kind]
      // A foe looks the way it goes: along its lane when it is set on one,
      // otherwise at the hero.
      const turn = locked ? foe.dir.x * 100 : b.player.x - foe.x
      if (!look.still && !look.rolls && Math.abs(turn) > 6) image.setFlipX(turn < 0)
      const [x, y] = look.feet
      const ground = foe.y + (look.drop ?? b.reach(foe) * (look.rolls ? 0.8 : 0.5))
      const span = image.width * look.scale * grown
      w.fillStyle(0x0b0910, 0.4)
      w.fillEllipse(foe.x, ground, span * (look.flies ? 0.5 : 0.75), span * 0.22)
      // Each foe keeps its own step, so a crowd does not hop as one.
      const walking = foe.speed > 0 && (foe.mode === 'chase' || foe.mode === 'charge')
      const swing = look.step && walking ? Math.sin((b.elapsed * foe.speed) / look.step * Math.PI + index * 1.7) : 0
      const hover = look.flies ? look.flies + Math.sin(b.elapsed * 5 + index) * 3 : 0
      // Wings beat: the picture narrows and widens.
      const beat = look.flies ? 1 - 0.14 * (0.5 + 0.5 * Math.sin(b.elapsed * 30 + index)) : 1
      // Each time the Warder has risen it leans further into its stride.
      const fury = foe.kind === 'sentinel' ? Math.min(foe.falls, warderFire.length - 1) : 0
      const lean = walking ? (image.flipX ? -1 : 1) * 0.06 * fury : 0
      // An archer that has just loosed is thrown back against its aim.
      const loosed = b.elapsed - (this.loosedAt.get(foe) ?? -1)
      const heavy = foe.kind === 'archer'
      const kick = loosed >= 0 && loosed < loose.kick ? (heavy ? 8 : 4) * (1 - loosed / loose.kick) : 0
      // An archer of the court leans back as it draws its one heavy arrow.
      const drawn = heavy && foe.mode === 'aim' ? 1 - foe.timer / archerVolley.windup : 0
      image
        .setPosition(
          foe.x + pawing - foe.dir.x * (kick + 3 * drawn),
          (look.rolls ? foe.y : ground - hover - Math.abs(swing) * look.hop * (1 + 0.4 * fury)) - foe.dir.y * kick,
        )
        // The mass rolls, and faster while it is small.
        .setRotation(look.rolls ? (b.elapsed * foe.speed) / 24 : lean + swing * look.rock * (1 + 0.5 * fury) + (image.flipX ? 1 : -1) * 0.1 * drawn)
        .setScale(look.scale * grown * beat, look.scale * grown)
        .setOrigin(image.flipX ? 1 - x : x, y)
        .setDepth(nearness(ground))
      if (foe.kind === 'duchess') {
        // Her gown breathes; in the storm she sways and swells as she turns.
        const sway = b.shielded && b.storm.stage !== 'warn' ? Math.sin(b.elapsed * 9) : 0
        image.setScale(image.scaleX * (1 + 0.08 * Math.abs(sway)), image.scaleY * (1 + 0.012 * Math.sin(b.elapsed * 2.2)))
        image.rotation += sway * 0.05
      }
      if (foe.kind === 'portal') {
        // A gate grows out of the ground, a little too tall at first.
        if (!this.sprouted.has(foe)) this.sprouted.set(foe, b.elapsed)
        const up = Math.max(0, Math.min(1, (b.elapsed - this.sprouted.get(foe)!) / 0.5))
        image.setScale(image.scaleX * (0.6 + 0.4 * up), image.scaleY * up * (1 + 0.25 * Math.sin(up * Math.PI)))
      }
      if (look.heavy && walking) {
        // Stone feet come down hard: dust at every step.
        const steps = Math.floor((b.elapsed * foe.speed) / look.step + (index * 1.7) / Math.PI)
        if (this.stepped.has(foe) && this.stepped.get(foe) !== steps) {
          this.dust.push({ x: foe.x + (steps % 2 ? 7 : -7) * grown, y: ground, life: stride.dust, size: look.heavy * grown })
        }
        this.stepped.set(foe, steps)
      }
      if (foe.kind === 'retinue' && foe.mode === 'fling') {
        // A shard thrown out of a broken guardian tumbles through the air.
        image.rotation += b.elapsed * 16 + index
      }
      if (foe.kind === 'mass') {
        // It gulps as it swallows, and tears up the ground it rolls over.
        const gulp = this.pictures.find(effect => effect.event.type === 'absorb')
        const swell = gulp ? Math.sin((gulp.life / gulp.span) * Math.PI) : 0
        image.setScale(image.scaleX * (1 + 0.1 * swell), image.scaleY * (1 - 0.06 * swell))
        if (b.elapsed - (this.kicked.get(foe) ?? -1) > 0.09) {
          this.kicked.set(foe, b.elapsed)
          const away = Math.hypot(b.player.x - foe.x, b.player.y - foe.y) || 1
          const wide = Math.sin(b.elapsed * 47) * b.reach(foe) * 0.6
          this.dust.push({
            x: foe.x - ((b.player.x - foe.x) / away) * b.reach(foe) * 0.7 + wide,
            y: ground - ((b.player.y - foe.y) / away) * b.reach(foe) * 0.3,
            life: stride.dust,
            size: 1.4 * grown,
          })
        }
      }
      if (foe.kind === 'boar') {
        const side = image.flipX ? -1 : 1
        const was = this.doing.get(foe)
        this.doing.set(foe, foe.mode)
        // Dust from under the hooves, no more often than every `every` seconds.
        const kick = (every: number, back: number, size: number) => {
          if (b.elapsed - (this.kicked.get(foe) ?? -1) < every) return
          this.kicked.set(foe, b.elapsed)
          const wide = Math.sin(b.elapsed * 53) * 6
          this.dust.push({
            x: foe.x - foe.dir.x * back - foe.dir.y * wide,
            y: ground - foe.dir.y * back + foe.dir.x * wide,
            life: stride.dust,
            size,
          })
        }
        if (foe.mode === 'windup') {
          // It crouches lower and lower, head down, pawing dust behind it.
          const tense = 1 - foe.timer / boarCharge.windup
          image.setScale(image.scaleX * (1 + 0.06 * tense), image.scaleY * (1 - 0.1 * tense))
          image.rotation += side * 0.1 * tense
          kick(0.11, 20, 1.2)
        } else if (foe.mode === 'charge') {
          // Stretched flat out, with dust and pale after-images strung out behind.
          image.setScale(image.scaleX * 1.14, image.scaleY * 0.92)
          image.rotation += side * 0.05
          kick(0.03, 12, 1.5)
        } else if (foe.mode === 'rest') {
          // Spent: it skids to a stop in a cloud and stands heaving.
          if (was === 'charge') {
            for (let i = 0; i < 9; i++) {
              const turn = (i / 9) * Math.PI - Math.PI / 2 + Math.atan2(foe.dir.y, foe.dir.x)
              this.dust.push({ x: foe.x + Math.cos(turn) * 22, y: ground + Math.sin(turn) * 10, life: stride.dust, size: 2 })
            }
          }
          image.setScale(image.scaleX, image.scaleY * (1 + 0.035 * Math.sin(b.elapsed * 13)))
        }
      }
      if (struck) {
        // The blow comes from the hero's side: the foe is knocked the other way.
        const away = Math.hypot(foe.x - b.player.x, foe.y - b.player.y) || 1
        if (!look.still) {
          image.x += ((foe.x - b.player.x) / away) * blow.jolt * struck
          image.y += ((foe.y - b.player.y) / away) * blow.jolt * struck
        }
        for (let i = 0; i < 3; i++) {
          const turn = i * 2.1 + foe.x + since * 9
          const far = b.reach(foe) * 0.5 + (1 - struck) * 12
          sparks.push({ x: foe.x + Math.cos(turn) * far, y: foe.y - 6 + Math.sin(turn) * far, size: 2.2 * struck })
        }
      }
      const pose: Pose = {
        kind: foe.kind, x: image.x, y: image.y, rotation: image.rotation, scaleX: image.scaleX, scaleY: image.scaleY,
        originX: image.originX, originY: image.originY, flipX: image.flipX, depth: image.depth, reach: b.reach(foe),
      }
      this.poses.set(foe, pose)
      if (struck) flare(pose, 0.85 * struck)
      if (foe.kind === 'boar' && foe.mode === 'charge') {
        for (let i = 1; i <= 3; i++) {
          flare({ ...pose, x: pose.x - foe.dir.x * 15 * i, y: pose.y - foe.dir.y * 15 * i, depth: pose.depth - 0.00001 * i }, 0.34 - 0.09 * i)
        }
      }
      // The lit spot of the picture, wherever the foe has turned and hopped.
      const place = ([markX, markY]: [number, number]) => {
        const dx = ((image.flipX ? 1 - markX : markX) - image.originX) * image.displayWidth
        const dy = (markY - image.originY) * image.displayHeight
        return {
          x: image.x + dx * Math.cos(image.rotation) - dy * Math.sin(image.rotation),
          y: image.y + dx * Math.sin(image.rotation) + dy * Math.cos(image.rotation),
        }
      }
      const spot = look.mark && place(look.mark)
      const bow = look.bow && place(look.bow)
      if (bow) bows.set(foe, bow)
      // The bow flashes as the arrow leaves it.
      if (bow && loosed >= 0 && loosed < 0.2) {
        const spent = loosed / 0.2
        glints.push({ ...bow, size: (heavy ? 10 : 6) + (heavy ? 26 : 14) * spent, light: 0.7 * (1 - spent), color: heavy ? 0xfff6dc : 0xffb03c })
      }
      image.setAlpha(foe.mode === 'down' ? 0.35 : foe.kind === 'guard' && foe !== b.lit ? 0.6 : 1)
      // A health bar under every boss and under each gate of the Duchess. A
      // candle guard shows it only while lit, a fallen Warder not at all.
      const boss = (bossIds as readonly string[]).includes(foe.kind)
      if ((boss || foe.kind === 'portal') && foe.mode !== 'down' && (foe.kind !== 'guard' || foe === b.lit)) {
        bars.push({
          x: foe.x,
          // Just under the picture, wherever its lower edge is.
          y: image.y + (1 - image.originY) * image.displayHeight + 5,
          span: foe.kind === 'portal' ? 44 : foe.kind === 'duchess' ? 96 : Math.max(28, b.reach(foe) * 2.2),
          left: Math.max(0, Math.min(1, foe.health / foe.full)),
          color: foe.kind === 'portal' ? 0xd877e6 : 0xe7bd78,
          // The Warder's lives: those still to take burn, those taken are dark.
          pips: foe.kind === 'sentinel'
            ? Array.from({ length: warderRule.lives }, (_, life) => life >= foe.falls ? warderFire[fury].color : 0x3a3540)
            : [],
        })
      }
      if (foe.mode === 'windup') {
        const progress = 1 - foe.timer / boarCharge.windup
        const { x, y } = foe.dir
        const side = boarCharge.width / 2
        const far = { x: foe.x + x * boarCharge.length, y: foe.y + y * boarCharge.length }
        // The whole lane shows faintly at once; a hotter fill runs down it as
        // the charge nears, between two bright edges, with arrowheads pointing
        // the way the boar will come.
        const lane = (length: number, light: number) => {
          const end = { x: foe.x + x * length, y: foe.y + y * length }
          w.fillStyle(0xff5a3c, light)
          w.beginPath()
          w.moveTo(foe.x - y * side, foe.y + x * side)
          w.lineTo(end.x - y * side, end.y + x * side)
          w.lineTo(end.x + y * side, end.y - x * side)
          w.lineTo(foe.x + y * side, foe.y - x * side)
          w.closePath()
          w.fillPath()
        }
        lane(boarCharge.length, 0.1)
        lane(boarCharge.length * progress, 0.12 + 0.2 * progress)
        w.lineStyle(1.5, 0xff8a6a, 0.25 + 0.45 * progress)
        for (const edge of [-side, side]) {
          w.lineBetween(foe.x - y * edge, foe.y + x * edge, far.x - y * edge, far.y + x * edge)
        }
        w.lineStyle(2.5, 0xffb49c, 0.3 + 0.5 * progress)
        for (let i = 0; i < 4; i++) {
          const along = ((i + (b.elapsed * 2) % 1) / 4) * boarCharge.length
          const tip = { x: foe.x + x * along, y: foe.y + y * along }
          const back = { x: tip.x - x * 9, y: tip.y - y * 9 }
          w.lineBetween(back.x - y * 9, back.y + x * 9, tip.x, tip.y)
          w.lineBetween(back.x + y * 9, back.y - x * 9, tip.x, tip.y)
        }
      } else if (foe.mode === 'aim' || foe.mode === 'volley') {
        const sentry = foe.kind === 'guard'
        const windup = sentry ? guardRule.windup : archerVolley.windup
        const far = sentry ? guardRule.boltReach : archerVolley.arrowReach
        const progress = foe.mode === 'aim' ? 1 - foe.timer / windup : 1
        // The line leaves the bow and eases onto the arrow's true path, just
        // as the arrow will.
        const from = bow ?? foe
        const off = { x: from.x - foe.x, y: from.y - foe.y }
        // A thin warning that swells as the shot nears and nearly goes out
        // once arrows fly, so that they, not the line, catch the eye.
        const flying = foe.mode === 'volley'
        w.lineStyle(flying ? 1 : 1 + 1.5 * progress, 0xffe08a, flying ? 0.12 : 0.12 + 0.3 * progress)
        w.beginPath().moveTo(from.x, from.y)
        for (let flown = 17; flown <= loose.join; flown += 17) {
          w.lineTo(foe.x + foe.dir.x * flown + off.x * astray(flown), foe.y + foe.dir.y * flown + off.y * astray(flown))
        }
        w.lineTo(foe.x + foe.dir.x * far, foe.y + foe.dir.y * far).strokePath()
        // The drawn arrowhead glints brighter as the shot nears.
        if (foe.mode === 'aim') {
          glints.push({ ...from, size: 2 + 4 * progress, light: 0.2 + 0.4 * progress, color: sentry ? 0xffb03c : 0xfff0b8 })
        }
      }
      if (foe.kind === 'guard' && spot && foe === b.lit) {
        // The candle burns on the one archer that can be hurt.
        const flicker = 0.5 + 0.5 * Math.sin(b.elapsed * 14 + foe.tier)
        flames.push({ ...spot, size: 1.5 + 0.25 * flicker, color: 0xffb03c, core: 0xfff3c4 })
      }
      // The Warder's lantern burns cold, and goes out while it lies.
      if (foe.kind === 'sentinel' && spot && foe.mode !== 'down') {
        const waver = Math.sin(b.elapsed * (7 + 6 * fury))
        flames.push({ ...spot, size: 1.2 + 0.25 * fury + (0.12 + 0.06 * fury) * waver, ...warderFire[fury] })
      }
    })
    // The fallen sink into the ground: wider, flatter, paler, with one last flare.
    this.fallen.forEach((husk, index) => {
      const left = husk.life / husk.span
      const sunk = 1 - left
      const picture = this.husks[index] ??= this.add.image(0, 0, husk.kind)
      const pose = {
        ...husk,
        scaleX: husk.scaleX * (1 + 0.35 * sunk),
        scaleY: husk.scaleY * (1 - 0.75 * sunk ** 2),
        // What was in the air comes down as it falls.
        y: husk.y + (husk.originY < 0.8 ? husk.reach * sunk : 0),
      }
      picture
        .setTexture(husk.kind)
        .setVisible(true)
        .setPosition(pose.x, pose.y)
        .setRotation(pose.rotation)
        .setScale(pose.scaleX, pose.scaleY)
        .setOrigin(pose.originX, pose.originY)
        .setFlipX(pose.flipX)
        .setDepth(pose.depth)
        .setAlpha(left ** 0.7)
      if (left > 0.6) flare(pose, (left - 0.6) / 0.4)
      // Dust spreads along the ground under it.
      w.fillStyle(0xb9ad9c, 0.3 * left)
      w.fillEllipse(husk.x, husk.y, husk.reach * (1.5 + 2.5 * sunk), husk.reach * (0.5 + 0.8 * sunk))
      // Splinters fly up and out, then drop.
      const count = 5 + Math.round(husk.reach / 6)
      for (let i = 0; i < count; i++) {
        const turn = (i / count) * 2 * Math.PI + husk.x
        const far = husk.reach * (0.4 + 1.5 * sunk) * (0.7 + 0.3 * Math.sin(i * 7.3))
        const rise = Math.sin(sunk * Math.PI) * husk.reach * 0.9
        splints.push({
          x: husk.x + Math.cos(turn) * far,
          y: husk.y - husk.reach * 0.6 + Math.sin(turn) * far * 0.5 - rise,
          size: (1.5 + (i % 3)) * left,
          color: splinters[husk.kind],
        })
      }
    })
    this.husks.forEach((picture, index) => picture.setVisible(index < this.fallen.length))
    this.flares.forEach((copy, index) => copy.setVisible(index < flared))
    const pulse = 0.5 + 0.5 * Math.sin(b.elapsed * 6)
    // An arrow at the edge of the view points to what matters now: the boss in
    // the court, and in the duel the Duchess.
    const lord = b.stage === 'court' ? b.boss : undefined
    const beacon = b.stage === 'duel'
      ? b.duchess
      : lord
    if (beacon) {
      const view = b.camera()
      const inside =
        beacon.x > view.x && beacon.x < view.x + court.view.width &&
        beacon.y > view.y && beacon.y < view.y + court.view.height
      if (!inside) {
        const turn = Math.atan2(beacon.y - b.player.y, beacon.x - b.player.x)
        const ax = Math.max(view.x + 26, Math.min(view.x + court.view.width - 26, beacon.x))
        const ay = Math.max(view.y + 26, Math.min(view.y + court.view.height - 26, beacon.y))
        w.fillStyle(b.stage === 'duel' ? 0xd877e6 : 0xf4f1e6, 0.6 + 0.4 * pulse)
        w.beginPath()
        w.moveTo(ax + Math.cos(turn) * 14, ay + Math.sin(turn) * 14)
        w.lineTo(ax + Math.cos(turn + 2.5) * 12, ay + Math.sin(turn + 2.5) * 12)
        w.lineTo(ax + Math.cos(turn - 2.5) * 12, ay + Math.sin(turn - 2.5) * 12)
        w.closePath()
        w.fillPath()
      }
    }
    // Blessed blade swings linger: a faint silver sweep on the ground and,
    // over it, crescents of moonlight that shimmer along the rim of the cut.
    for (const trail of b.trails) {
      const { at, facing, range, arc } = trail
      w.fillStyle(0xcfd8ff, 0.07)
      w.slice(at.x, at.y, range, facing - arc, facing + arc).fillPath()
      for (let i = 0; i < 3; i++) {
        const shimmer = 0.5 + 0.5 * Math.sin(b.elapsed * 9 + i * 2.1 + at.x)
        l.lineStyle(5 - i * 1.5, 0xa9c0ff, 0.1 + 0.16 * shimmer)
        l.beginPath().arc(at.x, at.y, range * (1 - i * 0.16), facing - arc, facing + arc).strokePath()
      }
      g.lineStyle(1.5, 0xf2f5ff, 0.45 + 0.25 * Math.sin(b.elapsed * 13 + at.y))
      g.beginPath().arc(at.x, at.y, range, facing - arc, facing + arc).strokePath()
      // Glints run along the edge, one after another.
      for (let i = 0; i < 5; i++) {
        const along = (b.elapsed * 1.6 + i / 5) % 1
        const turn = facing - arc + 2 * arc * along
        l.fillStyle(0xffffff, 0.8 * Math.sin(along * Math.PI))
        l.fillCircle(at.x + Math.cos(turn) * range, at.y + Math.sin(turn) * range, 2.2)
      }
    }
    // Fire seeds wait on the ground: a dark pod split by a glowing crack,
    // breathing red light and a thread of smoke. Red, so a seed is never
    // taken for a golden ember.
    for (const seed of b.seeds) {
      const glow = 0.5 + 0.5 * Math.sin(b.elapsed * 8 + seed.x)
      w.fillStyle(0x0b0910, 0.35)
      w.fillEllipse(seed.x + 1, seed.y + 4, 16, 6)
      for (const reach of [15, 10, 6]) {
        l.fillStyle(0xff3a1e, 0.1 + 0.08 * glow)
        l.fillCircle(seed.x, seed.y, reach)
      }
      g.fillStyle(0x3a1712, 1)
      g.fillEllipse(seed.x, seed.y, 13, 11)
      g.fillStyle(0x5a2018, 1)
      g.fillEllipse(seed.x - 1.5, seed.y - 1.5, 8, 6)
      g.lineStyle(2.2, 0xff5a30, 0.75 + 0.25 * glow)
      g.beginPath().moveTo(seed.x - 3, seed.y - 4).lineTo(seed.x + 1, seed.y - 1).lineTo(seed.x - 1, seed.y + 1).lineTo(seed.x + 3, seed.y + 4).strokePath()
      g.lineStyle(1, 0xffe0a0, 0.6 + 0.4 * glow)
      g.lineBetween(seed.x + 1, seed.y - 1, seed.x - 1, seed.y + 1)
      for (let i = 0; i < 3; i++) {
        const rise = (b.elapsed * 0.7 + i / 3 + seed.y * 0.01) % 1
        g.fillStyle(0x8a7f86, 0.22 * (1 - rise))
        g.fillCircle(seed.x + Math.sin(rise * 5 + seed.x) * 3, seed.y - 6 - rise * 20, 1.5 + rise * 2.5)
      }
    }
    const lady = b.stage === 'duel' ? b.duchess : undefined
    // The whirl of vines of her storm: four hoops of briar stacked up her
    // figure, turning against each other. The far half of each is drawn
    // behind her and the near half in front.
    const whirl = (pen: Phaser.GameObjects.Graphics, at: Point, near: boolean) => {
      for (let hoop = 0; hoop < 4; hoop++) {
        const wide = 62 + hoop * 7
        const high = wide * 0.42
        const lift = 34 - hoop * 27
        const spin = b.elapsed * (6 + hoop * 1.3) * (hoop % 2 ? -1 : 1)
        pen.lineStyle(5 - hoop * 0.7, hoop % 2 ? 0x9fc38a : 0x4b6b4a, 0.95)
        for (let strand = 0; strand < 3; strand++) {
          for (let step = 0; step < 9; step++) {
            const from = spin + (strand * 2 * Math.PI) / 3 + step * 0.15
            const to = from + 0.15
            if (Math.sin(from + 0.075) >= 0 !== near) continue
            pen.lineBetween(
              at.x + Math.cos(from) * wide, at.y + lift + Math.sin(from) * high,
              at.x + Math.cos(to) * wide, at.y + lift + Math.sin(to) * high,
            )
          }
        }
      }
    }
    const storming = lady && b.shielded && b.storm.stage !== 'warn' ? lady : undefined
    if (lady) {
      const { storm } = duelRule
      // Her anger darkens the ground under her, deeper with every phase.
      w.fillStyle(0xb02a55, 0.06 * b.duelPhase)
      w.fillEllipse(lady.x, lady.y + 34, 170, 64)
      if (b.storm.stage === 'warn') {
        // The storm is coming: a ring closing on her, the lanes the first
        // thorns will take, and leaves drawn in faster and faster.
        const progress = 1 - b.storm.timer / storm.windup
        w.lineStyle(3, 0xff5a7d, 0.5 + 0.4 * progress)
        w.strokeCircle(lady.x, lady.y, 60 + 180 * (1 - progress))
        w.lineStyle(1 + 2 * progress, 0xff5a7d, 0.12 + 0.4 * progress)
        for (let i = 0; i < storm.thorns; i++) {
          const aim = b.storm.turn + (i / storm.thorns) * Math.PI * 2
          w.lineBetween(lady.x, lady.y, lady.x + Math.cos(aim) * 420, lady.y + Math.sin(aim) * 420)
        }
        w.fillStyle(0x9fc38a, 0.8)
        for (let i = 0; i < 12; i++) {
          const turn = b.elapsed * (3 + 5 * progress) + i * 0.52
          const far = 50 + 150 * (1 - progress) * (0.5 + 0.5 * Math.sin(i * 2.4))
          w.fillCircle(lady.x + Math.cos(turn) * far, lady.y + Math.sin(turn) * far * 0.6, 2.5)
        }
      } else if (storming) {
        // The storm itself: no spell gets through the vines.
        w.fillStyle(0x2f4a30, 0.4)
        w.fillEllipse(lady.x, lady.y + 34, 170, 70)
        whirl(w, lady, false)
      }
      if (b.volley.warned) {
        // The thorns will fly along these lanes; sparks run down them to show the way.
        const { thorns, spread, reach, windup } = duelRule.volley
        const progress = 1 - b.volley.timer / windup
        for (let i = 0; i < thorns; i++) {
          const aim = b.volley.facing + ((i - (thorns - 1) / 2) * spread * Math.PI) / 180
          const cos = Math.cos(aim)
          const sin = Math.sin(aim)
          w.lineStyle(2 + 3 * progress, 0xff5a7d, 0.18 + 0.5 * progress)
          w.lineBetween(lady.x, lady.y, lady.x + cos * reach, lady.y + sin * reach)
          w.fillStyle(0xffd0da, 0.5 + 0.5 * progress)
          for (let spark = 0; spark < 3; spark++) {
            const along = (((b.elapsed * 1.8 + spark / 3) % 1) * reach)
            w.fillCircle(lady.x + cos * along, lady.y + sin * along, 2 + 2 * progress)
          }
        }
      }
    }
    // The four columns of the chapel: cover in the duel, rubble once they have taken too much.
    b.pillars.forEach((pillar, index) => {
      const standing = pillar.hits > 0
      const { radius, hits } = duelRule.pillar
      this.columns[index]
        .setTexture(standing ? 'pillar' : 'pillar-rubble')
        .setScale(standing ? 0.5 : 0.42)
        .setOrigin(standing ? 0.5 : 0.47, standing ? 0.8 : 0.6)
        .setDepth(nearness(pillar.y + (standing ? 8 : -6)))
      w.fillStyle(0x0b0910, 0.4)
      w.fillEllipse(pillar.x + 3, pillar.y + 6, 64, 24)
      if (standing && b.stage === 'duel') {
        // A ring on the ground marks cover; its bright part is what the column can still take.
        w.lineStyle(2, 0xffe08a, 0.18)
        w.strokeCircle(pillar.x, pillar.y, radius + 8)
        w.lineStyle(3, 0xffe08a, 0.65)
        w.beginPath().arc(pillar.x, pillar.y, radius + 8, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * pillar.hits) / hits).strokePath()
      }
    })
    // Briar patches: a filling ring while they are marked, a thicket once erupted.
    for (const spot of b.patches) {
      const { radius, windup, life } = duelRule.patch
      // The same thorns stand in the same places for the whole life of a patch,
      // spread evenly over its round. The nearer ones are drawn last.
      const count = 24
      const root = (i: number) => {
        const turn = i * 2.399 + spot.x
        const far = radius * 0.9 * Math.sqrt((i + 0.5) / count)
        return { x: spot.x + Math.cos(turn) * far, y: spot.y + Math.sin(turn) * far }
      }
      const order = Array.from({ length: count }, (_, i) => i).sort((a, c) => root(a).y - root(c).y)
      const thorn = (i: number, grown: number) => {
        const { x, y } = root(i)
        const tall = (14 + (i % 5) * 5) * grown
        const lean = Math.sin(b.elapsed * 2 + i) * 2.5 * grown
        w.fillStyle(i % 3 ? 0x4a2238 : 0x33472f, 1)
        w.fillTriangle(x - 6, y, x + 6, y, x + lean, y - tall)
        w.lineStyle(1.5, i % 3 ? 0xb85a7a : 0x9fc38a, 0.9)
        w.lineBetween(x - 6, y, x + lean, y - tall)
      }
      if (spot.warn > 0) {
        // The whole round is marked at once; tips push through one by one,
        // and it blinks in its last moments.
        const progress = 1 - spot.warn / windup
        w.fillStyle(0xb02a55, 0.1 + 0.22 * progress)
        w.fillCircle(spot.x, spot.y, radius)
        w.lineStyle(3, 0xff5a7d, 0.5 + 0.4 * progress)
        w.strokeCircle(spot.x, spot.y, radius)
        for (const i of order) if (i / count < progress) thorn(i, 0.3 * progress)
        if (progress > 0.75 && Math.floor(b.elapsed * 14) % 2) {
          w.lineStyle(2, 0xffffff, 0.6)
          w.strokeCircle(spot.x, spot.y, radius - 4)
        }
      } else {
        // The thicket shoots up too tall, settles, and sinks back at the end.
        const since = life - spot.life
        const burst = since < 0.3 ? 1 + 0.6 * Math.sin((since / 0.3) * Math.PI) : 1
        const wilt = Math.min(1, spot.life / 0.6)
        w.fillStyle(0x3d1f33, 0.55 * wilt)
        w.fillCircle(spot.x, spot.y, radius)
        w.lineStyle(3, 0x8d3a5c, 0.9 * wilt)
        w.strokeCircle(spot.x, spot.y, radius)
        for (const i of order) thorn(i, burst * wilt)
      }
    }
    while (this.oils.length < b.oils.length) {
      this.oils.push(this.add.image(0, 0, 'oil').setDepth(0.5))
    }
    // What lies on the ground to be picked up: a painted picture at half its
    // size, a shadow under it and a soft light of its own colour over it.
    const lights: { x: number; y: number; reach: number; color: number; light: number }[] = []
    this.oils.forEach((image, index) => {
      const drop = b.oils[index]
      image.setVisible(!!drop)
      if (!drop) return
      // Oil that is about to burn out blinks, faster towards the end.
      const left = Math.min(1, drop.life / oil.fading)
      // It blinks out and back, three times a second at first and up to
      // eight by the end, and all but vanishes between the blinks.
      const spent = oil.fading - drop.life
      const lit = left < 1 && Math.sin(spent * (3 + 2.5 * (1 - left)) * 2 * Math.PI) < 0 ? 0.08 : 1
      image.setPosition(drop.x, drop.y - 2 * Math.sin(b.elapsed * 3 + drop.x)).setScale(0.5).setAlpha(lit)
      w.fillStyle(0x0b0910, 0.4 * lit)
      w.fillEllipse(drop.x, drop.y + 13, 22, 7)
      lights.push({ x: drop.x, y: drop.y, reach: 20, color: 0xffb45e, light: 0.16 * lit })
    })
    while (this.chests.length < b.reliquaries.length) {
      this.chests.push(this.add.image(0, 0, 'reliquary').setDepth(0.6))
    }
    this.chests.forEach((image, index) => {
      const chest = b.reliquaries[index]
      image.setVisible(!!chest)
      if (!chest) return
      const beat = Math.sin(b.elapsed * 5)
      image.setPosition(chest.x, chest.y).setScale(0.5 * (1 + 0.06 * beat))
      w.fillStyle(0x0b0910, 0.45)
      w.fillEllipse(chest.x, chest.y + 17, 40, 11)
      lights.push({ x: chest.x, y: chest.y, reach: 30 + 4 * beat, color: 0xffe08a, light: 0.16 })
    })
    while (this.embers.length < b.embers.length) {
      this.embers.push(this.add.image(0, 0, 'ember').setDepth(0.5))
    }
    this.embers.forEach((image, index) => {
      const ember = b.embers[index]
      image.setVisible(!!ember)
      if (!ember) return
      const beat = Math.sin(b.elapsed * 6 + ember.x)
      image.setPosition(ember.x, ember.y - 1.5 * beat).setScale(0.5 * (1 + 0.1 * beat))
      lights.push({ x: ember.x, y: ember.y, reach: 13 + 2 * beat, color: 0xffb45e, light: 0.2 })
    })
    for (const glow of lights) {
      // Many faint rings one inside another fade out softly at the edge.
      l.fillStyle(glow.color, glow.light * 0.3)
      for (let ring = 1; ring <= 6; ring++) l.fillCircle(glow.x, glow.y, (glow.reach * ring) / 6)
    }
    if (storming) whirl(g, storming, true)
    for (const spark of sparks) {
      l.fillStyle(0xffe9b8, 0.9)
      l.fillCircle(spark.x, spark.y, spark.size * 2)
      g.fillStyle(0xffffff, 1)
      g.fillCircle(spark.x, spark.y, spark.size)
    }
    for (const splint of splints) {
      g.fillStyle(splint.color, 1)
      g.fillCircle(splint.x, splint.y, splint.size)
    }
    for (const bar of bars) {
      g.fillStyle(0x17131c, 0.8)
      g.fillRect(bar.x - bar.span / 2 - 1, bar.y - 1, bar.span + 2, 7)
      g.fillStyle(bar.color, 1)
      g.fillRect(bar.x - bar.span / 2, bar.y, bar.span * bar.left, 5)
      bar.pips.forEach((color, i) => {
        const x = bar.x + (i - (bar.pips.length - 1) / 2) * 12
        g.fillStyle(0x17131c, 0.8)
        g.fillCircle(x, bar.y + 13, 5)
        g.fillStyle(color, 1)
        g.fillCircle(x, bar.y + 13, 3.5)
      })
    }
    for (const flame of flames) {
      // Rings of light laid one over another, brightest at the wick.
      for (const reach of [22, 16, 11, 7, 4]) {
        l.fillStyle(flame.color, 0.13)
        l.fillCircle(flame.x, flame.y - 2, reach * flame.size)
      }
      g.fillStyle(flame.core, 1)
      g.fillCircle(flame.x, flame.y - 2, 2.5 * flame.size)
    }
    // Firefly spirits ride their ring: a white spark in a green halo that
    // flickers, bobs a little and draws a tail of light behind it.
    const flies = b.spells.fireflies && b.stats('fireflies')
    if (flies) {
      const reach = b.flyReach
      for (let i = 0; i < b.swarmSize; i++) {
        const turn = b.flyTurn + (i * 2 * Math.PI) / b.swarmSize
        const place = (back: number): [number, number] => [
          b.player.x + Math.cos(turn - back) * reach,
          b.player.y + Math.sin(turn - back) * reach,
        ]
        const [x, y] = place(0)
        const flicker = 0.75 + 0.25 * Math.sin(b.elapsed * 17 + i * 2.3)
        const bob = Math.sin(b.elapsed * 6 + i * 1.7) * 2
        w.fillStyle(0xd8f59a, 0.1)
        w.fillEllipse(x, y + 8, 22, 8)
        const tail = 30 / Math.max(30, reach)
        for (let k = 1; k <= 7; k++) {
          const [tx, ty] = place(k * tail / 7 * 1.6)
          l.fillStyle(0xb8e86a, 0.2 * (1 - k / 8))
          l.fillCircle(tx, ty + bob * (1 - k / 7), 6 - k * 0.6)
        }
        for (const halo of [15, 10, 6]) {
          l.fillStyle(0xc8f07a, 0.2 * flicker)
          l.fillCircle(x, y + bob, halo)
        }
        g.fillStyle(0xf6ffd6, 1)
        g.fillCircle(x, y + bob, 3.2 + 0.8 * flicker)
        // A pair of wings, beating.
        const beat = Math.abs(Math.sin(b.elapsed * 30 + i))
        g.fillStyle(0xeaffc0, 0.55)
        g.fillEllipse(x - 4, y + bob - 4 - beat * 2, 5, 2.5 + beat * 2)
        g.fillEllipse(x + 4, y + bob - 4 - beat * 2, 5, 2.5 + beat * 2)
      }
    }
    for (const glint of glints) {
      l.fillStyle(glint.color, glint.light)
      l.fillCircle(glint.x, glint.y, glint.size)
      l.fillCircle(glint.x, glint.y, glint.size * 0.5)
    }
    for (const arrow of b.arrows) {
      const speed = Math.hypot(arrow.vx, arrow.vy)
      const ux = arrow.vx / speed
      const uy = arrow.vy / speed
      if (arrow.by === 'thorn') {
        // A thorn of the Duchess: a dark barb with a pale edge, a red-hot tip
        // and a faint streak behind it.
        const { x, y } = arrow
        g.lineStyle(2, 0xff5a7d, 0.25)
        g.lineBetween(x - ux * 44, y - uy * 44, x - ux * 14, y - uy * 14)
        g.fillStyle(0x3f5a3e, 1)
        g.fillTriangle(x + ux * 8, y + uy * 8, x - ux * 14 - uy * 4.5, y - uy * 14 + ux * 4.5, x - ux * 14 + uy * 4.5, y - uy * 14 - ux * 4.5)
        g.lineStyle(1.5, 0x9fc38a, 1)
        g.lineBetween(x - ux * 14 - uy * 4.5, y - uy * 14 + ux * 4.5, x + ux * 8, y + uy * 8)
        l.fillStyle(0xff5a7d, 0.55)
        l.fillCircle(x + ux * 6, y + uy * 6, 4.5)
        continue
      }
      const flown = speed * ((arrow.by === 'bolt' ? guardRule.boltReach / guardRule.boltSpeed : archerVolley.arrowReach / archerVolley.arrowSpeed) - arrow.life)
      // A new arrow is matched to the archer standing where its flight began.
      let nock = this.nocked.get(arrow)
      if (!nock) {
        const start = { x: arrow.x - ux * flown, y: arrow.y - uy * flown }
        nock = { x: 0, y: 0 }
        for (const [foe, bow] of bows) {
          if (Math.hypot(foe.x - start.x, foe.y - start.y) > 12) continue
          nock = { x: bow.x - foe.x, y: bow.y - foe.y }
          this.loosedAt.set(foe, b.elapsed)
        }
        this.nocked.set(arrow, nock)
      }
      const x = arrow.x + nock.x * astray(flown)
      const y = arrow.y + nock.y * astray(flown)
      const fiery = arrow.by === 'bolt'
      // A long streak that thins out behind, a pale shaft on a dark edge so
      // that it shows on any ground, two feathers and a broad bright head.
      // The court archer's single arrow is half as large again as a bolt.
      const streak = fiery ? 0xffb03c : 0xfff6dc
      const big = fiery ? 1 : 1.5
      const back = (far: number, aside = 0) => [x - ux * far * big - uy * aside * big, y - uy * far * big + ux * aside * big] as const
      for (const [from, to, width, light] of fiery
        ? [[24, 48, 3, 0.45], [48, 76, 2.5, 0.25], [76, 108, 2, 0.1]]
        : [[24, 50, 4, 0.55], [50, 84, 3, 0.35], [84, 124, 2.5, 0.2], [124, 170, 2, 0.08]]) {
        // The streak never reaches back past the bow the arrow has just left.
        if (flown <= from * big) break
        const end = Math.min(to, flown / big)
        g.lineStyle(width, streak, light)
        g.lineBetween(...back(from), ...back(end))
      }
      g.lineStyle(5 * big, 0x17131c, 0.55)
      g.lineBetween(...back(25), ...back(-4))
      g.lineStyle(3 * big, 0xf3e6c4, 1)
      g.lineBetween(...back(24), ...back(0))
      g.lineStyle(2 * big, 0xffffff, 0.95)
      for (const side of [-1, 1]) g.lineBetween(...back(23), ...back(30, 5 * side))
      g.fillStyle(fiery ? 0xfff3c4 : 0xffffff, 1)
      g.fillTriangle(...back(-9), ...back(3, 5), ...back(3, -5))
      for (const reach of fiery ? [10, 6] : [20, 13, 7]) {
        l.fillStyle(streak, 0.2)
        l.fillCircle(...back(-3), reach)
      }
      if (fiery) {
        // A bolt of the Candle Guard carries the candle's fire on its head.
        const waver = 1 + 0.2 * Math.sin(b.elapsed * 40 + arrow.x)
        for (const reach of [16, 11, 6]) {
          l.fillStyle(0xffb03c, 0.22)
          l.fillCircle(x + ux * 2, y + uy * 2, reach * waver)
        }
      }
    }
    for (const { event, life, span } of this.pictures) {
      const fade = life / span
      if (event.type === 'kill') {
        // A ring of light where a foe was banished; the foe itself falls in splinters.
        g.lineStyle(2, 0xffdb93, 0.8 * fade)
        g.strokeCircle(event.at.x, event.at.y, 8 + (1 - fade) * 22)
      } else if (event.type === 'level') {
        g.lineStyle(4, 0xe7bd78, fade)
        g.strokeCircle(b.player.x, b.player.y, 24 + (1 - fade) * 90)
      } else if (event.type === 'pickup') {
        g.lineStyle(1.5, 0xffc46b, fade)
        g.strokeCircle(event.at.x, event.at.y, 6 + (1 - fade) * 14)
      } else if (event.type === 'chain') {
        // The spark leaps on as a crooked fork of fire, redrawn as it fades.
        const { from, to } = event
        const dx = to.x - from.x
        const dy = to.y - from.y
        const long = Math.hypot(dx, dy) || 1
        const flick = Math.floor(life * 50)
        const bends: [number, number][] = [[from.x, from.y]]
        const joints = Math.max(3, Math.round(long / 16))
        for (let i = 1; i < joints; i++) {
          const off = Math.sin(i * 12.9898 + flick * 78.233 + from.x) * 43758.5453
          const side = ((off - Math.floor(off)) - 0.5) * Math.min(18, long * 0.25)
          bends.push([from.x + (dx * i) / joints - (dy / long) * side, from.y + (dy * i) / joints + (dx / long) * side])
        }
        bends.push([to.x, to.y])
        for (const [pen, width, color, alpha] of [[l, 9, 0xff9a3c, 0.3], [l, 5, 0xffc86b, 0.45], [g, 2, 0xfff3c4, 1]] as const) {
          pen.lineStyle(width, color, alpha * fade)
          pen.beginPath().moveTo(bends[0][0], bends[0][1])
          for (const [x, y] of bends.slice(1)) pen.lineTo(x, y)
          pen.strokePath()
        }
        for (const reach of [16, 10, 5]) {
          l.fillStyle(0xffc86b, 0.3 * fade)
          l.fillCircle(to.x, to.y, reach * (1.3 - fade * 0.3))
        }
      } else if (event.type === 'burst') {
        this.blast(event.at, event.radius, fade, { glow: 0xff5a2a, fire: 0xff7a30, core: 0xffe7b0, rim: 0xff6a4a })
      } else if (event.type === 'sting') {
        // A green spark where a spirit stung.
        const { x, y } = event.at
        for (const reach of [14, 8]) {
          l.fillStyle(0xc8f07a, 0.35 * fade)
          l.fillCircle(x, y, reach * (1.4 - fade))
        }
        g.lineStyle(2, 0xf6ffd6, fade)
        for (let i = 0; i < 4; i++) {
          const turn = Math.PI / 4 + (i * Math.PI) / 2 + x
          const near = 3 + (1 - fade) * 6
          const far = near + 7 * fade + 2
          g.lineBetween(x + Math.cos(turn) * near, y + Math.sin(turn) * near, x + Math.cos(turn) * far, y + Math.sin(turn) * far)
        }
      } else if (event.type === 'bloom') {
        this.blast(event.at, event.radius, fade, { glow: 0xff9a3c, fire: 0xffb347, core: 0xfff3c4, rim: 0xffd27a })
      } else if (event.type === 'split') {
        // A guardian breaks along its seam: a flash of the gold inside it,
        // cracks of light, stone dust and lumps of rock thrown out and down.
        const { x, y } = event.at
        const progress = 1 - fade
        const big = 1.4 - event.tier * 0.35
        for (const wide of [46, 30, 16]) {
          l.fillStyle(0xffd27a, 0.2 * fade ** 2)
          l.fillCircle(x, y, wide * big)
        }
        g.fillStyle(0xa39da6, 0.3 * fade)
        g.fillCircle(x, y, (30 + progress * 60) * big)
        g.lineStyle(3, 0xffd27a, fade)
        for (let i = 0; i < 7; i++) {
          const turn = i * 0.9 + x
          const far = (20 + progress * 55) * big
          g.lineBetween(x + Math.cos(turn) * far * 0.4, y + Math.sin(turn) * far * 0.4, x + Math.cos(turn) * far, y + Math.sin(turn) * far)
        }
        for (let i = 0; i < 12; i++) {
          const turn = i * 0.52 + y
          const far = (14 + progress * 80 * (0.6 + 0.4 * Math.sin(i * 5.1))) * big
          const rise = Math.sin(progress * Math.PI) * 34 * big
          g.fillStyle(i % 2 ? 0xb1acb4 : 0x7b7580, 1)
          g.fillCircle(x + Math.cos(turn) * far, y + Math.sin(turn) * far * 0.6 - rise, (2.5 + (i % 3) * 1.5) * big * (0.4 + 0.6 * fade))
        }
      } else if (event.type === 'fall' || event.type === 'rise') {
        g.lineStyle(4, 0xbfe3ff, fade)
        g.strokeCircle(event.at.x, event.at.y, event.type === 'fall' ? 46 + (1 - fade) * 50 : 96 - (1 - fade) * 50)
      } else if (event.type === 'summon' || event.type === 'felled') {
        g.lineStyle(4, 0x9fc38a, fade)
        g.strokeCircle(event.at.x, event.at.y, 30 + (1 - fade) * 70)
      } else if (event.type === 'erupt') {
        g.lineStyle(5, 0xff5a7d, fade)
        g.strokeCircle(event.at.x, event.at.y, event.radius * (0.7 + 0.3 * (1 - fade)))
        l.fillStyle(0xff5a7d, 0.3 * fade)
        l.fillCircle(event.at.x, event.at.y, event.radius * 0.9)
      } else if (event.type === 'phase' && lady) {
        g.lineStyle(6, 0xff5a7d, fade)
        g.strokeCircle(lady.x, lady.y, 60 + (1 - fade) * 260)
      } else if (event.type === 'absorb') {
        // A briarling dragged into the Briar Mass: a root lashes out to it and
        // is reeled back in with the catch.
        const { from, to } = event
        const reach = fade
        const tip = { x: to.x + (from.x - to.x) * reach, y: to.y + (from.y - to.y) * reach }
        g.lineStyle(6, 0x63394a, 1)
        g.lineBetween(to.x, to.y, tip.x, tip.y)
        g.lineStyle(2.5, 0xbe8265, 1)
        g.lineBetween(to.x, to.y, tip.x, tip.y)
        g.fillStyle(0xbe8265, 1)
        g.fillCircle(tip.x, tip.y, 6 * (0.5 + 0.5 * fade))
        l.fillStyle(0xff9d6b, 0.18 * fade)
        l.fillCircle(to.x, to.y, 24 + (1 - fade) * 20)
      } else if (event.type === 'mend') {
        // A moth mends: motes of golden dust drift down an arc from it to the
        // foe, which glows and sheds sparks upward.
        const from = { x: event.from.x, y: event.from.y - 26 }
        const { to } = event
        const progress = 1 - fade
        const along = (t: number) => ({
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 16,
        })
        g.lineStyle(1, 0xffe08a, 0.3 * fade)
        for (let i = 0; i < 8; i++) {
          const a = along(i / 8)
          const c = along((i + 1) / 8)
          g.lineBetween(a.x, a.y, c.x, c.y)
        }
        for (let i = 0; i < 9; i++) {
          const t = progress * 1.5 - i * 0.07
          if (t <= 0 || t >= 1) continue
          const mote = along(t)
          const drift = Math.sin(b.elapsed * 20 + i * 3) * 2.5
          l.fillStyle(0xffe08a, 0.75)
          l.fillCircle(mote.x + drift, mote.y, 4 - i * 0.3)
          g.fillStyle(0xfff6d8, 1)
          g.fillCircle(mote.x + drift, mote.y, 1.4)
        }
        for (const wide of [20, 12]) {
          l.fillStyle(0xffe08a, 0.28 * fade)
          l.fillCircle(to.x, to.y, wide + 6 * progress)
        }
        g.fillStyle(0xfff6d8, fade)
        for (let i = 0; i < 4; i++) {
          g.fillCircle(to.x + (i - 1.5) * 7, to.y - 4 - progress * (16 + i * 5), 1.6)
        }
      } else if (event.type === 'open') {
        g.lineStyle(3, 0xffe08a, fade)
        g.strokeCircle(event.at.x, event.at.y, 14 + (1 - fade) * 40)
      } else if (event.type === 'heal') {
        g.lineStyle(2.5, 0xa9efd9, fade)
        g.strokeCircle(b.player.x, b.player.y, 20 + (1 - fade) * 18)
      } else if (event.type === 'slash') {
        // The reach of the swing shows faintly on the ground. Over it a bright
        // crescent sweeps from one edge to the other and trails light behind.
        const { at, facing, range, arc } = event
        const progress = 1 - fade
        w.fillStyle(0xcfd8ff, 0.16 * fade)
        w.slice(at.x, at.y, range, facing - arc, facing + arc).fillPath()
        const swept = 1 - (1 - Math.min(1, progress / 0.6)) ** 2
        const edge = facing - arc + 2 * arc * swept
        const tail = 2 * arc * swept
        const inner = Math.max(18, range * 0.38)
        // Three crescents of light, each shorter and so brighter towards the
        // blade. A crescent is full width at the blade and thins to the rim.
        for (const share of [1, 0.6, 0.3]) {
          const rim: Phaser.Math.Vector2[] = []
          const hollow: Phaser.Math.Vector2[] = []
          for (let i = 0; i <= 16; i++) {
            const back = i / 16
            const turn = edge - tail * share * back
            const near = inner + (range - inner) * back ** 0.7
            rim.push(new Phaser.Math.Vector2(at.x + Math.cos(turn) * range, at.y + Math.sin(turn) * range))
            hollow.unshift(new Phaser.Math.Vector2(at.x + Math.cos(turn) * near, at.y + Math.sin(turn) * near))
          }
          l.fillStyle(0xa9c0ff, 0.3 * fade)
          l.fillPoints([...rim, ...hollow], true)
        }
        const cos = Math.cos(edge)
        const sin = Math.sin(edge)
        g.lineStyle(3, 0xffffff, fade)
        g.lineBetween(at.x + cos * inner, at.y + sin * inner, at.x + cos * range, at.y + sin * range)
        g.lineStyle(2.5, 0xf2f5ff, fade)
        g.beginPath().arc(at.x, at.y, range, edge - tail * 0.6, edge).strokePath()
        // Sparks fly off the tip of the blade.
        for (let i = 0; i < 4; i++) {
          const turn = edge - i * 0.07
          const far = range + 4 + i * 5 * progress
          l.fillStyle(0xffffff, fade * (1 - i / 4))
          l.fillCircle(at.x + Math.cos(turn) * far, at.y + Math.sin(turn) * far, 2.4 - i * 0.45)
        }
      } else if (event.type === 'block' || event.type === 'crumble') {
        // Stone dust where a column took a thorn, more when it falls.
        g.fillStyle(0xb5aab2, 0.5 * fade)
        g.fillCircle(event.at.x, event.at.y, (event.type === 'crumble' ? 60 : 30) * (1.2 - fade))
      } else if (event.type === 'portal') {
        g.lineStyle(4, 0xd877e6, fade)
        g.strokeCircle(event.at.x, event.at.y, 80 - (1 - fade) * 50)
      } else if (event.type === 'toll') {
        // The stroke flashes, then a heavy wave rolls out to the edge of its
        // reach with two fainter echoes behind, raising dust along its front.
        const { x, y } = event.at
        const progress = 1 - fade
        const front = event.radius * (1 - (1 - progress) ** 3)
        l.fillStyle(0xffd27a, 0.25 * fade ** 3)
        l.fillCircle(x, y, event.radius * 0.6)
        w.fillStyle(0xe7bd78, 0.1 * fade)
        w.fillCircle(x, y, front)
        for (let i = 0; i < 3; i++) {
          const since = progress - i * 0.16
          if (since <= 0) continue
          g.lineStyle(1 + (7 - i * 2.5) * fade, i ? 0xe7bd78 : 0xffe3a8, fade * (1 - i * 0.3))
          g.strokeCircle(x, y, event.radius * (1 - (1 - since) ** 3))
        }
        for (let i = 0; i < 16; i++) {
          const turn = (i / 16) * 2 * Math.PI + x
          const cos = Math.cos(turn)
          const sin = Math.sin(turn)
          w.fillStyle(0xb9ad9c, 0.3 * fade)
          w.fillCircle(x + cos * front, y + sin * front, 3 + 4 * progress)
          if (i % 2) continue
          l.lineStyle(2, 0xffd27a, 0.6 * fade)
          l.lineBetween(x + cos * front * 0.8, y + sin * front * 0.8, x + cos * front * 0.97, y + sin * front * 0.97)
        }
      }
    }
    for (const { shot, life } of this.bolts) {
      // Witchfire leaps from what the hero holds, not from under their feet:
      // a bright drop with a flickering tail that bursts into sparks on the foe.
      const { to } = shot
      const from = this.hand
      const progress = 1 - life / bolt.life
      const at = (t: number) => ({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 8,
      })
      if (progress < bolt.flight) {
        const flown = progress / bolt.flight
        for (let i = 7; i >= 0; i--) {
          const t = flown - i * 0.05
          if (t < 0) continue
          const spot = at(t)
          const flicker = 1 + 0.25 * Math.sin(b.elapsed * 90 + i * 2)
          l.fillStyle(i ? 0xff9a3c : 0xffc46b, i ? 0.5 * (1 - i / 8) : 0.6)
          l.fillCircle(spot.x, spot.y, (i ? 5 - i * 0.5 : 8) * flicker)
        }
        const head = at(flown)
        g.fillStyle(0xfff3c4, 1)
        g.fillCircle(head.x, head.y, 3)
      } else {
        const burst = (progress - bolt.flight) / (1 - bolt.flight)
        l.fillStyle(0xffb45e, 0.55 * (1 - burst))
        l.fillCircle(to.x, to.y, 7 + burst * 11)
        g.lineStyle(2, 0xffdb93, 1 - burst)
        g.strokeCircle(to.x, to.y, 5 + burst * 14)
        for (let i = 0; i < 7; i++) {
          const turn = (i / 7) * 2 * Math.PI + to.x
          const far = 5 + burst * 17
          g.fillStyle(0xfff3c4, 1 - burst)
          g.fillCircle(to.x + Math.cos(turn) * far, to.y + Math.sin(turn) * far, 2 * (1 - burst) + 0.4)
        }
      }
    }
    // The fallen Warder: a ring on the ground closes as the moment of its rising nears.
    if (lord?.mode === 'down') {
      const left = lord.timer / warderRule.rest
      g.fillStyle(0xbfe3ff, 0.12)
      g.fillCircle(lord.x, lord.y, 46)
      g.lineStyle(3, 0xbfe3ff, 0.5 + 0.4 * pulse)
      g.strokeCircle(lord.x, lord.y, 46)
      g.lineStyle(4, 0xffffff, 0.9)
      g.beginPath()
      g.arc(lord.x, lord.y, 46, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - left))
      g.strokePath()
    }
    // First-run tips, remembered in the save as soon as each is learned.
    const copy = messages[language]
    const running = b.phase === 'playing' || b.phase === 'choosing'
    const learnt = this.tutor.seen.size
    // While a boss is in the court its own hint matters more: the lessons wait.
    const lesson = running && !lord && !lady
      ? this.tutor.watch({
        walked: this.walked,
        embers: b.embers.length,
        gathered: b.level > 1 || b.xp > 0 ? 1 : 0,
        choosing: b.phase === 'choosing' && !b.openingChest && !b.blessing,
        pawing: b.foes.some(foe => foe.kind === 'boar' && foe.mode === 'windup'),
        aiming: b.foes.some(foe => foe.kind === 'archer' && foe.mode === 'aim'),
        chest: b.reliquaries.length > 0 || b.openingChest,
      })
      : undefined
    if (this.tutor.seen.size !== learnt) {
      this.progress = { ...this.progress, tips: tipIds.filter(id => this.tutor.seen.has(id)) }
      store(this.progress)
    }
    const trial = b.phase === 'playing' && lord
      ? lord.kind === 'mass' ? copy.massHint
        : lord.kind === 'sentinel' ? copy.warderHint
          : lord.kind === 'retinue' ? copy.retinueHint : copy.guardHint
      : ''
    const duel = b.phase === 'playing' && lady ? (b.storm.stage === 'calm' ? copy.duel.fight : copy.duel.storm) : ''
    const tip = lesson ? copy.tips[lesson] : trial || duel
    if (hint.textContent !== tip) hint.textContent = tip
    hint.hidden = !tip
    // The clock counts down to the next boss; while a boss lives it shows the
    // boss's health instead.
    const next = b.nextBoss
    const timer = lady
      ? Math.ceil((100 * Math.max(0, lady.health)) / lady.full) + '%'
      : lord
        ? Math.ceil(100 * b.bossLeft) + '%'
        : next && b.stage === 'court'
          ? timeText(Math.ceil(next.inSeconds))
          : '0%'
    const heading = (
      b.stage === 'duel' ? copy.bosses.duchess
        : lord ? copy.bosses[lord.kind as BossId]
          : copy.bossIn(copy.bosses[next!.boss])
    ).toUpperCase() + (
      lord?.kind === 'sentinel' ? ` ${lord.falls + 1}/${warderRule.lives}`
        : lord?.kind === 'retinue' || lord?.kind === 'guard'
          ? ` ×${b.foes.filter(foe => foe.kind === lord.kind).length}` : ''
    )
    if (clockLabel.textContent !== heading) clockLabel.textContent = heading
    const count = String(b.kills).padStart(2, '0')
    if (clock.textContent !== timer) clock.textContent = timer
    if (kills.textContent !== count) kills.textContent = count
    const goal = xpGoal(b.level)
    const growth = b.level + ':' + b.xp
    if (this.lastGrowth !== growth) {
      level.textContent = String(b.level)
      xpFill.style.width = (100 * b.xp) / goal + '%'
      xp.setAttribute('aria-valuemax', String(goal))
      xp.setAttribute('aria-valuenow', String(b.xp))
      xp.setAttribute('aria-label', messages[language].xpValue(b.xp, goal))
      this.lastGrowth = growth
    }
    const learned = b.loadout.join() + JSON.stringify(b.relics) + JSON.stringify(b.blessed)
    if (this.lastSlots !== learned) {
      const copy = messages[language]
      const held = Object.entries(b.relics)
      relicList.replaceChildren(
        ...Array.from({ length: relicRule.slots }, (_, index) => {
          const slot = document.createElement('span')
          const relic = held[index]
          slot.setAttribute('role', 'listitem')
          slot.className = relic ? '' : 'empty'
          if (relic) slot.append(icon(relic[0] as RelicId), `${copy.relics[relic[0] as RelicId].name} ${relic[1]}`)
          else slot.textContent = '—'
          if (!relic) slot.setAttribute('aria-label', copy.emptySlot)
          return slot
        }),
      )
      slots.replaceChildren(
        ...Array.from({ length: loadout.slots }, (_, index) => {
          const slot = document.createElement('span')
          const spell = b.loadout[index]
          slot.setAttribute('role', 'listitem')
          slot.className = spell ? '' : 'empty'
          if (spell) slot.append(icon(spell), copy.spells[spell].name + (b.blessed[spell] ? ' ✦' : ''))
          else slot.textContent = '—'
          if (!spell) slot.setAttribute('aria-label', copy.emptySlot)
          return slot
        }),
      )
      this.lastSlots = learned
    }
    // The pilgrim's cloak adds pips, so the row is rebuilt to the current maximum.
    const pips = b.armor + b.maxArmor * 1000
    if (this.lastArmor !== pips) {
      armor.replaceChildren(
        ...Array.from({ length: Math.min(b.maxArmor, 12) }, (_, i) => {
          const pip = document.createElement('i')
          pip.classList.toggle('lost', i >= b.armor)
          return pip
        }),
      )
      armor.setAttribute('aria-label', messages[language].armorValue(b.armor, b.maxArmor))
      this.lastArmor = pips
    }
    if (this.lastPhase !== b.phase) {
      if (b.phase === 'choosing') this.keys.clear()
      this.showPhase()
      if (b.phase === 'paused' || b.phase === 'won' || b.phase === 'lost')
        action.focus({ preventScroll: true })
    }
    this.lastPhase = b.phase
  }

  // A burst of fire on the ground: a flash, a ring of flame rolling out to
  // the edge of its reach, tongues of fire and sparks thrown past it.
  private blast(at: Point, radius: number, fade: number, hue: { glow: number; fire: number; core: number; rim: number }) {
    const { warnings: w, effects: g, shine: l } = this
    const progress = 1 - fade
    const front = radius * (1 - (1 - progress) ** 3)
    w.fillStyle(0x0b0910, 0.22 * fade)
    w.fillEllipse(at.x, at.y, front * 1.7, front * 1.5)
    for (const share of [0.75, 0.5, 0.28]) {
      l.fillStyle(hue.core, 0.15 * fade ** 3)
      l.fillCircle(at.x, at.y, radius * share)
    }
    for (const [width, alpha] of [[14, 0.14], [8, 0.2], [3, 0.4]] as const) {
      l.lineStyle(width * (0.4 + fade), hue.glow, alpha * fade)
      l.strokeCircle(at.x, at.y, front)
    }
    g.lineStyle(1.2, hue.rim, 0.55 * fade)
    g.strokeCircle(at.x, at.y, front)
    const tongues = Math.max(14, Math.round(radius / 4))
    for (let i = 0; i < tongues; i++) {
      const noise = Math.sin(i * 91.7 + at.x * 0.37 + at.y * 0.11) * 43758.5453
      const odd = noise - Math.floor(noise)
      const turn = ((i + odd * 0.7) / tongues) * 2 * Math.PI
      const cos = Math.cos(turn)
      const sin = Math.sin(turn)
      const root = front * (0.3 + 0.4 * odd)
      const tip = front * (0.9 + 0.28 * odd)
      const wide = (1.5 + 2.5 * odd) * (0.5 + fade)
      l.fillStyle(hue.fire, 0.4 * fade)
      l.fillTriangle(
        at.x + cos * root - sin * wide, at.y + sin * root + cos * wide,
        at.x + cos * root + sin * wide, at.y + sin * root - cos * wide,
        at.x + cos * tip, at.y + sin * tip,
      )
      if (i % 3) continue
      // A spark flies on past the rim and falls back.
      const far = radius * (0.7 + (0.5 + 0.4 * odd) * progress)
      const lift = Math.sin(progress * Math.PI) * (10 + 14 * odd)
      g.fillStyle(hue.core, fade)
      g.fillCircle(at.x + cos * far, at.y + sin * far - lift, 1.2 + 1.6 * fade)
    }
  }

  private pick(index: number) {
    if (this.battle.offer[index]) this.sfx.play('pick')
    this.battle.choose(index)
    this.renderBattle()
    if (this.battle.phase === 'choosing') this.showCards()
  }

  private showCards() {
    const copy = messages[language]
    const chest = this.battle.openingChest
    const bless = this.battle.blessing
    cardsLabel.textContent = chest ? copy.chestLabel : bless ? copy.blessLabel : copy.chooseLabel
    status.textContent = chest ? copy.chestLabel : bless ? copy.blessLabel : copy.status.choosing
    cardsTitle.textContent = chest
      ? copy.chestTitle
      : bless ? copy.blessTitle : copy.levelTitle(this.battle.choiceLevel)
    cardsMessage.textContent = chest ? copy.chestMessage : bless ? copy.blessMessage : copy.chooseMessage
    choices.replaceChildren(
      ...this.battle.offer.map((card, index) => {
        const button = document.createElement('button')
        const key = document.createElement('kbd')
        const group = document.createElement('em')
        const name = document.createElement('b')
        const detail = document.createElement('span')
        button.type = 'button'
        key.textContent = String(index + 1)
        if (card.kind === 'bless') {
          button.className = 'bless'
          group.textContent = copy.blessGroup
          name.textContent = copy.spells[card.spell].name
          detail.textContent = copy.blessings[card.spell]
        } else if (card.kind === 'relic') {
          const relic = copy.relics[card.relic]
          button.className = 'relic'
          group.textContent = card.level === 1 ? copy.newRelic : copy.relicLevel(card.level)
          name.textContent = relic.name
          detail.textContent = relic.about
        } else if (card.kind === 'learn') {
          const spell = copy.spells[card.spell]
          button.className = 'learn'
          group.textContent = copy.newSpell
          name.textContent = spell.name
          detail.textContent = spell.about
        } else {
          const { title, stat } = copy.upgrades[card.id]
          group.textContent = copy.spells[card.spell].name
          name.textContent = title
          detail.textContent = `${stat} ${shown(card.from)} → ${shown(card.to)}`
        }
        button.append(icon(card.kind === 'relic' ? card.relic : card.spell), key, group, name, detail)
        button.onclick = () => this.pick(index)
        return button
      }),
    )
    choices.querySelector('button')?.focus({ preventScroll: true })
  }

  private showPhase() {
    const b = this.battle
    const copy = messages[language]
    status.textContent =
      b.phase === 'playing' && b.stage === 'duel'
        ? copy.duel.statuses[b.duelPhase - 1]
        : copy.status[b.phase]
    panel.hidden = b.phase === 'playing' || b.phase === 'choosing'
    cards.hidden = b.phase !== 'choosing'
    stats.hidden = b.phase !== 'won' && b.phase !== 'lost'
    pause.disabled = b.phase !== 'playing'
    if (b.phase === 'choosing') this.showCards()
    if (b.phase === 'playing' || b.phase === 'choosing') return
    for (const picker of [heroList, levelList, recordLine, variantRow]) picker.hidden = b.phase === 'paused'
    const screen = copy[b.phase]
    label.textContent = screen.label
    title.textContent = screen.title
    if (b.phase === 'ready' || b.phase === 'paused') {
      message.textContent = copy[b.phase].message
      action.textContent = copy[b.phase].action
    } else {
      message.textContent = [
        copy.build(b.loadout.map(id => copy.spells[id].name).join(', ')),
        copy.heroLine(copy.heroes[b.hero].name),
        ...b.loadout.filter(id => b.blessed[id]).map(id => copy.blessLine(copy.spells[id].name)),
        ...(Object.keys(b.relics).length
          ? [copy.relicLine(Object.entries(b.relics).map(([id, level]) => `${copy.relics[id as RelicId].name} ${level}`).join(', '))]
          : []),
        copy.felledLine(b.felled, bossIds.length),
        ...(b.stage === 'duel' ? [copy.phaseLine(b.duelPhase)] : []),
        copy.difficultyLine(copy.difficulties[b.difficulty - 1].name),
        ...this.rewards.map(reward =>
          reward.kind === 'difficulty'
            ? copy.rewardDifficulty(copy.difficulties[reward.level - 1].name)
            : reward.kind === 'hero'
              ? copy.rewardHero(copy.heroes[reward.hero].name)
              : reward.kind === 'variant'
                ? copy.rewardVariant(copy.heroes[reward.hero].name, copy.relics[heroes[reward.hero].variant].name)
                : copy.rewardRecord,
        ),
        ...(b.phase === 'lost' ? [copy.fell[b.stage]] : []),
      ].join(' ')
      action.textContent = copy.retry
      this.showStats()
    }
  }

  // The numbers of the finished run, a section at a time.
  private showStats() {
    const copy = messages[language]
    const words = copy.stats
    const r = report(this.battle)
    const locale = language === 'ru' ? 'ru-RU' : 'en-US'
    const num = (value: number, digits = 0) =>
      value.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits })
    const percent = (share: number) => `${num(share * 100)}%`
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
      const node = document.createElement(tag)
      node.textContent = text
      if (className) node.className = className
      return node
    }
    // A table: the first column holds names, the rest hold numbers.
    const table = (head: string[], rows: string[][]) => {
      const grid = make('table')
      const top = grid.createTHead().insertRow()
      for (const text of head) top.append(make('th', text))
      const body = grid.createTBody()
      for (const cells of rows) {
        const row = body.insertRow()
        cells.forEach((text, index) => row.append(make(index ? 'td' : 'th', text)))
      }
      return grid
    }
    statsTitle.textContent = words.title
    statsTabs.setAttribute('aria-label', words.tabsLabel)
    statsTabs.replaceChildren(
      ...statTabs.map(id => {
        const tab = make('button', words.tabs[id])
        tab.type = 'button'
        tab.setAttribute('role', 'tab')
        tab.setAttribute('aria-selected', String(id === this.statTab))
        tab.onclick = () => {
          this.statTab = id
          this.showStats()
        }
        return tab
      }),
    )
    statsBody.dataset.tab = this.statTab
    if (this.statTab === 'summary') {
      const timeBest = this.rewards.some(reward => reward.kind === 'record')
      const tiles: [string, string, boolean][] = [
        [words.time, timeText(Math.floor(r.time)), timeBest],
        [words.felled, `${r.felled} / ${bossIds.length}`, false],
        [words.kills, num(r.kills), this.bests.includes('kills')],
        [words.damage, num(r.damage), this.bests.includes('damage')],
        [words.dps, num(r.dps, 1), this.bests.includes('dps')],
        [words.wounds, num(r.wounds), false],
        [words.level, num(r.level), false],
        [words.cards, num(r.cards), false],
      ]
      const list = make('dl', '', 'tiles')
      for (const [name, value, best] of tiles) {
        const tile = make('div')
        const figure = make('dd', value)
        if (best) figure.append(make('em', words.best))
        tile.append(make('dt', name), figure)
        list.append(tile)
      }
      statsBody.replaceChildren(list)
    } else if (this.statTab === 'damage') {
      statsBody.replaceChildren(
        table(
          [words.spell, words.dealt, words.share, words.banished, words.rate],
          r.spells.map(row => [
            copy.spells[row.id].name, num(row.damage), percent(row.share), num(row.kills), num(row.dps, 1),
          ]),
        ),
        make('p', [
          words.hardest(Number(r.hardest.toFixed(1)).toLocaleString(locale)),
          words.split(num(r.bossDamage), percent(r.bossDamage / Math.max(1, r.damage)), num(r.damage - r.bossDamage)),
        ].join(' ')),
      )
    } else if (this.statTab === 'bosses') {
      statsBody.replaceChildren(
        table(
          [words.boss, words.fight, words.hurt, words.note],
          r.bosses.map(row => {
            if (!row.came) return [copy.bosses[row.id], '—', '—', words.absent]
            const feat = row.id === 'mass'
              ? words.feats.mass(row.count)
              : row.id === 'duchess'
                ? words.feats.duchess(row.count, r.pillars)
                : words.feats[row.id](row.count, row.of)
            return [
              copy.bosses[row.id], timeText(Math.floor(row.time)), num(row.wounds),
              `${row.felled ? words.down : words.stood} · ${feat}`,
            ]
          }),
        ),
      )
    } else if (r.sources.length) {
      const named = { ...copy.bosses, ...words.sources }
      statsBody.replaceChildren(
        table(
          [words.source, words.pips, words.share],
          r.sources.map(({ by, pips }) => [
            by in named ? named[by as keyof typeof named] : copy[by as 'briarling'],
            num(pips), percent(pips / r.wounds),
          ]),
        ),
      )
    } else {
      statsBody.replaceChildren(make('p', words.unhurt))
    }
  }
}

// The painted picture of every spell and relic, by its id.
const iconPictures = import.meta.glob<string>('./sprites/icons/*.webp', { eager: true, import: 'default' })

// The picture of a spell or relic.
function icon(id: SpellId | RelicId) {
  const picture = document.createElement('i')
  picture.className = 'icon'
  const image = document.createElement('img')
  image.src = iconPictures[`./sprites/icons/${id}.webp`]
  image.alt = ''
  image.draggable = false
  picture.append(image)
  return picture
}

function shown(value: number) {
  return String(Number(value.toFixed(1)))
}

new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game',
  width: court.view.width,
  height: court.view.height,
  backgroundColor: '#30352d',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
  scene: Arena,
})
