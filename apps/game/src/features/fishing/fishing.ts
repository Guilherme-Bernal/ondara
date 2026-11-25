const TAU = Math.PI * 2

/** Converte graus em radianos. */
export const radians = (degrees: number): number => (degrees * Math.PI) / 180

/**
 * Soma de ondas de mesma amplitude e fases `phases` (em graus), normalizada de 0 a 1:
 * 1 é todas em fase (crista com crista) e 0 é cancelamento total.
 */
export function combined(phases: readonly number[]): number {
  let re = 0
  let im = 0
  for (const phase of phases) {
    re += Math.cos(radians(phase))
    im += Math.sin(radians(phase))
  }
  return Math.hypot(re, im) / phases.length
}

/** Quanto a onda do peixe "bate" com a da linha no tempo `t`: sobe e desce a cada `period` segundos. */
export function beat(t: number, period: number): number {
  return Math.abs(Math.cos((Math.PI * t) / period))
}

/** A fase (em graus) da segunda onda no tempo `t`, para desenhar o batimento. */
export function beatPhase(t: number, period: number): number {
  return ((TAU * t) / period) * (180 / Math.PI)
}

/** O peixe morde quando as ondas estão quase perfeitamente em fase. */
export const BITE_THRESHOLD = 0.95

export const biteAt = (t: number, period: number): boolean => beat(t, period) >= BITE_THRESHOLD

/** Uma onda para desenhar: amplitude entre 0 e 1 e fase em graus. */
export interface WaveShape {
  readonly amplitude: number
  readonly phase: number
}

/** Altura (entre -1 e 1) de uma onda no ponto `x` (0 a 1), com `cycles` ciclos visíveis. */
export function heightAt(wave: WaveShape, x: number, cycles: number, time = 0): number {
  return wave.amplitude * Math.sin(TAU * (cycles * x - time) + radians(wave.phase))
}

/** Altura da soma das ondas no mesmo ponto. */
export function sumHeightAt(
  waves: readonly WaveShape[],
  x: number,
  cycles: number,
  time = 0,
): number {
  return waves.reduce((total, wave) => total + heightAt(wave, x, cycles, time), 0)
}
