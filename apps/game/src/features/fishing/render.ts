import { tuning, waveAt, type Sim } from './sim'

export const SCENE_WIDTH = 560
export const SCENE_HEIGHT = 300
const WATER = 84
const SCOPE_TOP = 150
const SCOPE_HEIGHT = 140
/** Quantos segundos de onda o osciloscópio mostra. */
const WINDOW = 1.2

const px = (value: number): number => Math.round(value)

function trace(
  context: CanvasRenderingContext2D,
  sample: (ago: number) => number,
  color: string,
  width: number,
  middle: number,
  scale: number,
): void {
  context.strokeStyle = color
  context.lineWidth = width
  context.beginPath()
  for (let x = 0; x <= SCENE_WIDTH; x += 2) {
    const ago = (1 - x / SCENE_WIDTH) * WINDOW
    const y = middle - sample(ago) * scale
    if (x === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  }
  context.stroke()
}

/** Desenha o rio, a boia, o peixe e o osciloscópio com as ondas e a soma. */
export function drawScene(
  context: CanvasRenderingContext2D,
  sim: Sim | undefined,
  time: number,
): void {
  context.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT)
  // Céu e água.
  context.fillStyle = '#10142a'
  context.fillRect(0, 0, SCENE_WIDTH, WATER)
  context.fillStyle = '#16315a'
  context.fillRect(0, WATER, SCENE_WIDTH, SCOPE_TOP - WATER)
  context.fillStyle = '#0a0a1a'
  context.fillRect(0, SCOPE_TOP, SCENE_WIDTH, SCOPE_HEIGHT + 10)

  const sum = sim
    ? (waveAt(sim.youPhase, sim.youFreq, 0) + waveAt(sim.fishPhase, sim.fishFreq, 0)) / 2
    : 0
  const match = sim ? tuning(sim) : 0

  // Vara, linha e boia.
  const bobberX = 150
  const bobberY = WATER - 4 - sum * 9
  context.strokeStyle = '#6b4a2a'
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(28, 14)
  context.lineTo(64, 6)
  context.stroke()
  context.strokeStyle = '#dcdce8'
  context.lineWidth = 1
  context.beginPath()
  context.moveTo(64, 6)
  context.lineTo(bobberX, bobberY)
  context.stroke()
  context.fillStyle = '#e8484f'
  context.fillRect(px(bobberX - 4), px(bobberY - 4), 8, 8)
  context.fillStyle = '#ffffff'
  context.fillRect(px(bobberX - 4), px(bobberY - 4), 8, 3)

  // Ondulações da água: crescem com a sintonia.
  context.strokeStyle = `rgba(160, 220, 255, ${String(0.2 + 0.6 * match)})`
  context.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const radius = ((time * 22 + i * 14) % 42) * (0.4 + match)
    context.beginPath()
    context.ellipse(bobberX, WATER, radius + 4, (radius + 4) / 3, 0, 0, Math.PI * 2)
    context.stroke()
  }

  // Peixe: nada para perto da boia conforme a captura avança.
  const progress = sim?.progress ?? 0
  const fishX = 430 - progress * 230
  const fishY =
    118 + Math.sin(time * 2) * 6 + (sim ? waveAt(sim.fishPhase, sim.fishFreq, 0) * 6 : 0)
  const escaping = sim?.status === 'escaped'
  context.fillStyle = escaping ? '#8a8a9a' : match > 0.85 ? '#7ff0c0' : '#4fb0d8'
  context.fillRect(px(fishX - 14), px(fishY - 6), 24, 12)
  context.fillRect(px(fishX + 10), px(fishY - 10), 8, 20)
  context.fillStyle = '#0a0a1a'
  context.fillRect(px(fishX - 10), px(fishY - 3), 3, 3)

  // Osciloscópio.
  const middle = SCOPE_TOP + SCOPE_HEIGHT / 2 + 4
  const scale = SCOPE_HEIGHT / 2 - 10
  context.strokeStyle = '#27274a'
  context.lineWidth = 1
  context.beginPath()
  context.moveTo(0, middle)
  context.lineTo(SCENE_WIDTH, middle)
  context.stroke()
  if (!sim) return
  trace(
    context,
    (ago) => waveAt(sim.youPhase, sim.youFreq, ago),
    '#a78bfa',
    1.5,
    middle,
    scale * 0.5,
  )
  trace(
    context,
    (ago) => waveAt(sim.fishPhase, sim.fishFreq, ago),
    '#67e8f9',
    1.5,
    middle,
    scale * 0.5,
  )
  trace(
    context,
    (ago) =>
      (waveAt(sim.youPhase, sim.youFreq, ago) + waveAt(sim.fishPhase, sim.fishFreq, ago)) / 2,
    '#ffffff',
    3,
    middle,
    scale,
  )
}
