import { heightAt, sumHeightAt, type WaveShape } from './fishing'

const CYCLES = 2.5
const COLORS = ['#a78bfa', '#67e8f9', '#fbbf24'] as const

/** Desenha cada onda (fina) e a soma (grossa e branca) num canvas. `time` rola as ondas. */
export function drawWaves(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  waves: readonly WaveShape[],
  time: number,
): void {
  context.clearRect(0, 0, width, height)
  context.fillStyle = '#0a0a1a'
  context.fillRect(0, 0, width, height)
  const middle = height / 2
  const scale = (height / 2 - 6) / waves.length
  context.strokeStyle = '#27274a'
  context.lineWidth = 1
  context.beginPath()
  context.moveTo(0, middle)
  context.lineTo(width, middle)
  context.stroke()

  const trace = (
    height_: (x: number) => number,
    color: string,
    line: number,
    factor: number,
  ): void => {
    context.strokeStyle = color
    context.lineWidth = line
    context.beginPath()
    for (let px = 0; px <= width; px += 2) {
      const y = middle - height_(px / width) * factor
      if (px === 0) context.moveTo(px, y)
      else context.lineTo(px, y)
    }
    context.stroke()
  }

  waves.forEach((wave, index) => {
    trace(
      (x) => heightAt(wave, x, CYCLES, time),
      COLORS[index % COLORS.length] ?? '#fff',
      1.5,
      scale,
    )
  })
  trace((x) => sumHeightAt(waves, x, CYCLES, time), '#ffffff', 3, scale)
}
