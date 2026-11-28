import { court } from './content'

type Pen = CanvasRenderingContext2D

function texture(width: number, height: number, paint: (pen: Pen) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  return canvas
}

function box(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  p.fillStyle = color
  p.fillRect(x, y, w, h)
}

function circle(p: Pen, x: number, y: number, radius: number, color: string) {
  p.beginPath()
  p.arc(x, y, radius, 0, Math.PI * 2)
  p.fillStyle = color
  p.fill()
}

// Where clusters of candles mark the edge of the court.
export const candleSpots = (() => {
  const { width, height } = court
  const spots: { x: number; y: number }[] = []
  for (let x = 57; x < width; x += (width - 114) / 6) {
    if (Math.abs(x - court.gate.x) > 150) spots.push({ x, y: 96 })
    spots.push({ x, y: height - 81 })
  }
  for (let y = 81 + (height - 162) / 3; y < height - 100; y += (height - 162) / 3) {
    spots.push({ x: 57, y }, { x: width - 57, y })
  }
  return spots
})()
// Where the altar of the chapel stands: by the west wall, under a piece of
// the wall that is left.
export const altarSpot = { x: 210, y: 545 }

// The floor of the court is put together from painted pictures: a tile of
// flagstones laid over the whole of it, the rose of the chapel at its middle,
// a hedge along each wall (seen from the front on the far wall, from above on
// the others) and the gate in the far wall. What stands in the court is
// placed by the scene; here only its light falls on the ground.
export function floorTexture(pictures: Record<'tile' | 'rose' | 'hedgeTop' | 'hedge' | 'gate', HTMLImageElement>) {
  const { tile, rose, hedgeTop, hedge, gate } = pictures
  const { width, height } = court
  return texture(width, height, (p) => {
    let seed = 701
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    // One tile is three flagstones wide; a veil of night over it keeps the
    // figures brighter than the ground they stand on.
    const paving = texture(288, 288, pen => pen.drawImage(tile, 0, 0, 288, 288))
    p.fillStyle = p.createPattern(paving, 'repeat')!
    p.fillRect(0, 0, width, height)
    box(p, 0, 0, width, height, '#17131c40')

    // A worn side path leads from the rose to the grave.
    const centre = { x: width / 2, y: height / 2 }
    p.lineCap = 'round'
    for (const [line, color] of [[58, '#8a7c7222'], [40, '#9a8b7f1f']] as const) {
      p.strokeStyle = color
      p.lineWidth = line
      p.beginPath()
      p.moveTo(centre.x, centre.y)
      p.quadraticCurveTo(court.grave.x - 260, centre.y + 40, court.grave.x - 30, court.grave.y)
      p.stroke()
    }
    p.lineWidth = 1
    // What is left of the chapel: a paved round, kept clear for the fight.
    // Its columns stand on it as pictures of their own, placed by the scene.
    circle(p, centre.x, centre.y, 196, '#3a343a55')
    p.strokeStyle = '#5a5058'
    p.lineWidth = 3
    p.beginPath()
    p.arc(centre.x, centre.y, 196, 0, Math.PI * 2)
    p.stroke()
    p.lineWidth = 1
    const light = (x: number, y: number, reach: number, color: string) => {
      const glow = p.createRadialGradient(x, y, 2, x, y, reach)
      glow.addColorStop(0, color)
      glow.addColorStop(1, color.slice(0, 7) + '00')
      p.fillStyle = glow
      p.fillRect(x - reach, y - reach, reach * 2, reach * 2)
    }
    light(altarSpot.x, altarSpot.y, 80, '#f3ba6955')
    p.drawImage(rose, centre.x - 142, centre.y - 142, 284, 284)
    for (let i = 0; i < 11500 * (width * height) / 490000; i++) {
      box(p, random()*width, random()*height, 2, 1,
        random() < .5 ? '#15121b1c' : '#d6beb315')
    }

    // The hedge leaves the fighting area readable. Seen from above it grows
    // in from the near wall and the side walls; the strip is turned to line each.
    const deep = 62
    const long = (hedgeTop.width / hedgeTop.height) * deep
    for (const turn of [[1,0,0,-1,0,height], [0,1,1,0,0,0], [0,1,-1,0,width,0]]) {
      p.save()
      p.transform(turn[0], turn[1], turn[2], turn[3], turn[4], turn[5])
      for (let x = 0; x < (turn[0] ? width : height); x += long) p.drawImage(hedgeTop, x, -8, long + 1, deep)
      p.restore()
    }
    // The far wall is seen from the front: a tall hedge with the gate to the
    // throne garden set in it and a cold light spilling out under the bars.
    const tall = 84
    const wide = (hedge.width / hedge.height) * tall
    for (let x = 0; x < width; x += wide) p.drawImage(hedge, x, 0, wide + 1, tall)
    light(court.gate.x, court.gate.y + 110, 170, '#8d5f7a66')
    const high = 150
    const across = (gate.width / gate.height) * high
    p.drawImage(gate, court.gate.x - across / 2, 0, across, high)
    // Candles mark the edge of the court.
    for (const spot of candleSpots) light(spot.x, spot.y, 52, '#f3ba6966')
  })
}

// The warm light of a carried lamp, laid over the hero and the floor around.
export function glowTexture() {
  return texture(120, 120, p => {
    const glow = p.createRadialGradient(60, 60, 2, 60, 60, 60)
    glow.addColorStop(0, '#ffd98a99')
    glow.addColorStop(0.25, '#ffb85a44')
    glow.addColorStop(1, '#ff9a3c00')
    p.fillStyle = glow
    p.fillRect(0, 0, 120, 120)
  })
}

