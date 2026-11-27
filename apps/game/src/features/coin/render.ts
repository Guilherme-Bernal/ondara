import { STEP_SECONDS, type Flight } from './plinko'

export const BOARD_WIDTH = 560
export const BOARD_HEIGHT = 390
const CENTER = BOARD_WIDTH / 2
const TOP = 56
/** Altura útil dos baldes, em pixels. */
const BUCKET_HEIGHT = 96

interface Geometry {
  readonly spacing: number
  readonly rowHeight: number
  readonly bucketTop: number
  readonly bucketBottom: number
}

function geometry(rows: number): Geometry {
  const spacing = rows <= 4 ? 64 : 50
  const rowHeight = rows <= 4 ? 40 : 32
  const bucketTop = TOP + rows * rowHeight + 14
  return { spacing, rowHeight, bucketTop, bucketBottom: bucketTop + BUCKET_HEIGHT }
}

const pegX = (g: Geometry, row: number, index: number): number =>
  CENTER + (index - row / 2) * g.spacing
const pegY = (g: Geometry, row: number): number => TOP + row * g.rowHeight
const bucketX = (g: Geometry, rows: number, bucket: number): number =>
  CENTER + (bucket - rows / 2) * g.spacing

export interface SceneData {
  readonly rows: number
  readonly counts: readonly number[]
  readonly landed: number
  /** Chance teórica de cada balde (0 a 1), se for para mostrar. */
  readonly expected?: readonly number[]
  /** Balde-alvo a destacar. */
  readonly target?: number
  /** Balde apostado a destacar. */
  readonly bet?: number
  readonly flights: readonly Flight[]
}

/** Posição da bolinha `t` segundos depois de solta. */
export function ballPoint(
  path: readonly (0 | 1)[],
  t: number,
  rows: number,
): { x: number; y: number } {
  const g = geometry(rows)
  // Nós do caminho: a largada, cada pino tocado e, por fim, o balde.
  const nodes: { x: number; y: number }[] = [{ x: CENTER, y: TOP - 30 }]
  let rights = 0
  for (let row = 0; row < rows; row++) {
    nodes.push({ x: pegX(g, row, rights), y: pegY(g, row) - 8 })
    rights += path[row] ?? 0
  }
  nodes.push({ x: bucketX(g, rows, rights), y: g.bucketTop + 10 })
  const u = Math.min(t / STEP_SECONDS, nodes.length - 1)
  const index = Math.min(Math.floor(u), nodes.length - 2)
  const frac = u - index
  const from = nodes[index] ?? { x: CENTER, y: TOP }
  const to = nodes[index + 1] ?? from
  const arc = index === 0 ? 0 : Math.sin(frac * Math.PI) * 9
  return { x: from.x + (to.x - from.x) * frac, y: from.y + (to.y - from.y) * frac - arc }
}

const px = (value: number): number => Math.round(value)

/** Desenha o tabuleiro: pinos, baldes com a pilha real, a chance teórica e as bolinhas. */
export function drawBoard(context: CanvasRenderingContext2D, scene: SceneData): void {
  const { rows } = scene
  const g = geometry(rows)
  context.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)
  context.fillStyle = '#0d1026'
  context.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT)

  // Baldes.
  context.font = '12px monospace'
  context.textAlign = 'center'
  for (let bucket = 0; bucket <= rows; bucket++) {
    const x = bucketX(g, rows, bucket)
    const left = x - g.spacing / 2 + 3
    const width = g.spacing - 6
    const isTarget = scene.target === bucket
    const isBet = scene.bet === bucket
    context.fillStyle = '#14183a'
    context.fillRect(px(left), g.bucketTop, width, BUCKET_HEIGHT)
    context.strokeStyle = isTarget ? '#fbbf24' : isBet ? '#67e8f9' : '#34346a'
    context.lineWidth = isTarget || isBet ? 3 : 1
    context.strokeRect(px(left), g.bucketTop, width, BUCKET_HEIGHT)

    const count = scene.counts[bucket] ?? 0
    if (scene.landed > 0) {
      const height = (count / scene.landed) * (BUCKET_HEIGHT - 4)
      context.fillStyle = '#a78bfa'
      context.fillRect(px(left + 4), px(g.bucketBottom - 2 - height), width - 8, px(height))
    }
    const chance = scene.expected?.[bucket]
    if (chance !== undefined) {
      const height = chance * (BUCKET_HEIGHT - 4)
      context.strokeStyle = '#ffffff'
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(px(left + 2), px(g.bucketBottom - 2 - height))
      context.lineTo(px(left + width - 2), px(g.bucketBottom - 2 - height))
      context.stroke()
    }
    context.fillStyle = '#e2e8f0'
    context.fillText(String(bucket), x, g.bucketBottom + 16)
    context.fillStyle = '#94a3b8'
    context.fillText(String(count), x, g.bucketTop - 4)
    if (isTarget) {
      context.fillStyle = '#fbbf24'
      context.fillText('ALVO', x, g.bucketBottom + 30)
    }
  }

  // Pinos.
  context.fillStyle = '#cbd5e1'
  for (let row = 0; row < rows; row++) {
    for (let index = 0; index <= row; index++) {
      context.fillRect(px(pegX(g, row, index) - 3), px(pegY(g, row) - 3), 6, 6)
    }
  }

  // Bolinhas no ar.
  for (const flight of scene.flights) {
    const point = ballPoint(flight.path, flight.t, rows)
    context.fillStyle = '#fbbf24'
    context.fillRect(px(point.x - 5), px(point.y - 5), 10, 10)
    context.fillStyle = '#fff7d6'
    context.fillRect(px(point.x - 5), px(point.y - 5), 4, 4)
  }
}
