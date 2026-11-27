import { PICK_SECONDS } from './levels'
import type { Batch, Pair, Spot } from './stores/garden'

export const FARM_WIDTH = 560
export const FARM_HEIGHT = 340

const SUN = '#f59e0b'
const SHADE = '#34d399'
const SOIL = '#5b3a24'
const SOIL_DARK = '#3d2616'

export interface FarmScene {
  readonly kind: 'collapse' | 'twins' | 'batch' | 'stall'
  readonly spots: readonly Spot[]
  readonly cursor: number
  readonly rows: readonly { kind: string; pairs: readonly Pair[] }[]
  readonly pairRow: number
  readonly pairCol: number
  readonly batch: Batch | undefined
  readonly picks: number
  readonly jars: number
  readonly jarsGoal: number
  readonly patience: number
  readonly patienceMax: number
  readonly timeLeft: number
  readonly timeMax: number
}

const px = (value: number): number => Math.round(value)

function tomato(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
  color = '#e8484f',
): void {
  context.globalAlpha = alpha
  context.fillStyle = color
  context.fillRect(px(x - 11), px(y - 9), 22, 20)
  context.fillRect(px(x - 8), px(y - 12), 16, 4)
  context.fillStyle = '#3fae5a'
  context.fillRect(px(x - 3), px(y - 15), 6, 5)
  context.fillStyle = 'rgba(255,255,255,0.45)'
  context.fillRect(px(x - 8), px(y - 6), 5, 5)
  context.globalAlpha = 1
}

function label(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color = '#e2e8f0',
  size = 12,
): void {
  context.font = `${String(size)}px monospace`
  context.textAlign = 'center'
  context.fillStyle = color
  context.fillText(text, x, y)
}

function drawCollapse(context: CanvasRenderingContext2D, scene: FarmScene, time: number): void {
  scene.spots.forEach((spot, index) => {
    const col = index % 3
    const row = Math.floor(index / 3)
    const x = 28 + col * 178
    const y = 38 + row * 150
    const sun = { x, y: y + 20 }
    const shade = { x: x + 84, y: y + 20 }
    for (const [bed, box, color, name] of [
      [0, sun, SUN, 'A'],
      [1, shade, SHADE, 'B'],
    ] as const) {
      context.fillStyle = SOIL
      context.fillRect(box.x, box.y, 76, 76)
      context.strokeStyle = color
      context.lineWidth = 2
      context.strokeRect(box.x, box.y, 76, 76)
      label(context, name, box.x + 38, box.y + 94, color)
      const here = spot.bed === bed
      if (here && !spot.picked) tomato(context, box.x + 38, box.y + 44, 1)
    }
    if (spot.bed === undefined && !spot.picked) {
      // Superposição: o tomate pisca entre os dois canteiros, meio apagado em cada um.
      const blink = Math.floor(time * 5 + index) % 2
      tomato(context, sun.x + 38, sun.y + 44, blink === 0 ? 0.55 : 0.18)
      tomato(context, shade.x + 38, shade.y + 44, blink === 1 ? 0.55 : 0.18)
    }
    if (spot.picked) label(context, '✓ colhido', x + 80, y + 62, '#7ff0c0')
    if (scene.cursor === index) {
      context.strokeStyle = '#ffffff'
      context.lineWidth = 3
      context.strokeRect(x - 6, y + 12, 172, 92)
    }
  })
}

function drawTwins(context: CanvasRenderingContext2D, scene: FarmScene, time: number): void {
  scene.rows.forEach((row, rowIndex) => {
    const y = 40 + rowIndex * 150
    label(
      context,
      rowIndex === 0 ? 'FILEIRA DE CIMA' : 'FILEIRA DE BAIXO',
      FARM_WIDTH / 2,
      y - 6,
      '#a78bfa',
    )
    row.pairs.forEach((pair, col) => {
      const x = 14 + col * 67
      context.fillStyle = SOIL_DARK
      context.fillRect(x, y + 6, 62, 92)
      if (pair.looked) {
        for (const [dx, bed] of [
          [16, pair.first],
          [46, pair.second],
        ] as const) {
          tomato(context, x + dx, y + 40, 1)
          label(context, bed === 0 ? 'A' : 'B', x + dx, y + 70, bed === 0 ? SUN : SHADE, 13)
        }
        const same = pair.first === pair.second
        label(context, same ? '=' : '≠', x + 31, y + 92, same ? '#7ff0c0' : '#fca5a5', 15)
      } else {
        const blink = Math.floor(time * 5 + col + rowIndex) % 2
        tomato(context, x + 16, y + 40, blink === 0 ? 0.5 : 0.18)
        tomato(context, x + 46, y + 40, blink === 1 ? 0.5 : 0.18)
        label(context, '?', x + 31, y + 90, '#94a3b8', 14)
      }
    })
    if (scene.pairRow === rowIndex) {
      context.strokeStyle = '#ffffff'
      context.lineWidth = 3
      context.strokeRect(14 + scene.pairCol * 67 - 2, y + 4, 66, 96)
    }
  })
}

function drawBatch(context: CanvasRenderingContext2D, scene: FarmScene): void {
  // Pé de tomate: os tomates da leva aparecem verdes até serem colhidos, um a um.
  context.fillStyle = '#244a2a'
  context.fillRect(30, 60, 300, 14)
  const total = scene.picks
  const revealed = scene.batch ? Math.floor(scene.batch.t / PICK_SECONDS) : 0
  for (let i = 0; i < total; i++) {
    const x = 60 + i * 46
    const picked = scene.batch !== undefined && i < revealed
    const ripe = scene.batch?.ripe[i] ?? false
    context.fillStyle = '#244a2a'
    context.fillRect(x - 1, 74, 3, 18)
    if (!scene.batch) tomato(context, x, 112, 0.9, '#6f8f5a')
    else if (picked) tomato(context, x, 150, 1, ripe ? '#e8484f' : '#88c070')
    else tomato(context, x, 112, 0.9, '#6f8f5a')
    if (picked) label(context, ripe ? 'ponto' : 'verde', x, 184, ripe ? '#7ff0c0' : '#fca5a5', 10)
  }
  // Panela e vidros.
  context.fillStyle = '#3a3a52'
  context.fillRect(380, 90, 120, 70)
  context.fillStyle = '#e8484f'
  context.fillRect(388, 98, 104, 20)
  label(context, 'molho', 440, 148, '#e2e8f0', 12)
  for (let i = 0; i < scene.jarsGoal; i++) {
    const filled = i < scene.jars
    context.strokeStyle = '#cbd5e1'
    context.lineWidth = 2
    context.strokeRect(346 + i * 40, 200, 32, 44)
    if (filled) {
      context.fillStyle = '#e8484f'
      context.fillRect(349 + i * 40, 212, 26, 29)
    }
  }
}

function drawBars(context: CanvasRenderingContext2D, scene: FarmScene): void {
  if (scene.kind === 'batch') {
    const fraction = scene.timeLeft / scene.timeMax
    context.fillStyle = '#1b1b36'
    context.fillRect(30, 292, 500, 16)
    context.fillStyle = fraction < 0.25 ? '#e8484f' : '#fbbf24'
    context.fillRect(30, 292, px(500 * fraction), 16)
    label(context, `${String(Math.ceil(scene.timeLeft))} s`, FARM_WIDTH / 2, 322, '#e2e8f0')
  } else if (scene.kind === 'stall') {
    const fraction = scene.patience / scene.patienceMax
    context.fillStyle = '#1b1b36'
    context.fillRect(30, 292, 500, 16)
    context.fillStyle = fraction < 0.25 ? '#e8484f' : fraction < 0.5 ? '#fbbf24' : '#7ff0c0'
    context.fillRect(30, 292, px(500 * fraction), 16)
    label(context, 'paciência do cliente', FARM_WIDTH / 2, 322, '#e2e8f0')
  }
}

/** Desenha a horta da etapa atual. */
export function drawFarm(context: CanvasRenderingContext2D, scene: FarmScene, time: number): void {
  context.clearRect(0, 0, FARM_WIDTH, FARM_HEIGHT)
  context.fillStyle = '#16301d'
  context.fillRect(0, 0, FARM_WIDTH, FARM_HEIGHT)
  if (scene.kind === 'collapse') drawCollapse(context, scene, time)
  else if (scene.kind === 'twins') drawTwins(context, scene, time)
  else drawBatch(context, scene)
  drawBars(context, scene)
}
