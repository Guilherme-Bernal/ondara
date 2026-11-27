import type { Random } from '@ondara/quantum'

const TAU = Math.PI * 2

/** Frequências possíveis (ciclos por segundo), de meio em meio ciclo. */
export const FREQUENCIES = [1, 1.5, 2, 2.5, 3, 3.5, 4] as const
export const MIN_FREQ = 1
export const MAX_FREQ = 4
export const FREQ_STEP = 0.5
/** Quão rápido a fase da linha gira enquanto o jogador segura a tecla (rad/s). */
export const PHASE_RATE = 3
/** Sintonia mínima (0 a 1) para o peixe ser fisgado. */
export const BASE_THRESHOLD = 0.9
/** Sintonia abaixo da qual a linha estica, e acima da qual ela relaxa. */
const LOW = 0.6
const HIGH = 0.85
const TENSION_RISE = 0.15
const TENSION_FALL = 0.2
/** Segundos iniciais em que a linha ainda não estica, para dar tempo de entender. */
const GRACE = 5
/** Quanto o limiar e o tempo de captura são facilitados a cada fuga, até `MAX_ASSIST` fugas. */
const ASSIST_STEP = 0.03
export const MAX_ASSIST = 3

export interface FishConfig {
  /** Frequência inicial da onda do peixe. */
  readonly freq: number
  /** Quanto a fase do peixe escorrega (rad/s). */
  readonly drift: number
  /** De quantos em quantos segundos o peixe muda de frequência (0 = nunca). */
  readonly jumpEvery: number
  /** Segundos de sintonia seguida para fisgá-lo. */
  readonly hold: number
  /** Diferença de frequência com que a linha começa (0 = já na mesma). */
  readonly offset: number
}

export type SimStatus = 'playing' | 'caught' | 'escaped'

export interface Sim {
  readonly config: FishConfig
  readonly assist: number
  time: number
  /** Frequência da linha (a que o jogador controla) e a do peixe. */
  youFreq: number
  fishFreq: number
  /** Fases acumuladas, em radianos. A diferença entre elas decide a sintonia. */
  youPhase: number
  fishPhase: number
  nextJump: number
  /** 0 a 1: quanto da captura está feita. */
  progress: number
  /** 0 a 1: quão esticada está a linha. Em 1 o peixe escapa. */
  tension: number
  status: SimStatus
}

const clampFreq = (value: number): number => Math.min(MAX_FREQ, Math.max(MIN_FREQ, value))

/** Menor diferença de fase, em (-π, π], entre a linha e o peixe. */
export function phaseGap(sim: Sim): number {
  const raw = (sim.youPhase - sim.fishPhase) % TAU
  if (raw > Math.PI) return raw - TAU
  if (raw <= -Math.PI) return raw + TAU
  return raw
}

/** Sintonia entre as ondas, de 0 (se cancelam) a 1 (crista com crista). */
export function tuning(sim: Sim): number {
  return Math.abs(Math.cos(phaseGap(sim) / 2))
}

export const threshold = (sim: Sim): number => BASE_THRESHOLD - ASSIST_STEP * sim.assist
const holdTime = (sim: Sim): number => sim.config.hold * (1 - 0.1 * sim.assist)

/** Cria a pesca de um peixe. `assist` sobe a cada fuga e deixa a captura mais fácil. */
export function createSim(config: FishConfig, random: Random, assist = 0): Sim {
  const lower = config.freq - config.offset >= MIN_FREQ
  const youFreq = clampFreq(lower ? config.freq - config.offset : config.freq + config.offset)
  return {
    config,
    assist: Math.min(MAX_ASSIST, assist),
    time: 0,
    youFreq,
    fishFreq: config.freq,
    youPhase: 0,
    // O peixe começa fora de fase (entre 100° e 260°), então apertar nada não resolve.
    fishPhase: (random() * 160 + 100) * (Math.PI / 180),
    nextJump: config.jumpEvery,
    progress: 0,
    tension: 0,
    status: 'playing',
  }
}

/** Sobe (+1) ou desce (-1) a frequência da linha um degrau. Devolve se mudou. */
export function tune(sim: Sim, direction: 1 | -1): boolean {
  if (sim.status !== 'playing') return false
  const next = clampFreq(sim.youFreq + direction * FREQ_STEP)
  if (next === sim.youFreq) return false
  sim.youFreq = next
  return true
}

/** Direção em que o jogador deveria mexer na frequência (0 se já estão iguais). */
export function frequencyHint(sim: Sim): -1 | 0 | 1 {
  if (sim.fishFreq > sim.youFreq) return 1
  if (sim.fishFreq < sim.youFreq) return -1
  return 0
}

/** Avança a simulação `dt` segundos. `phaseInput` gira a fase da linha (-1, 0 ou 1). */
export function step(sim: Sim, dt: number, phaseInput: -1 | 0 | 1, random: Random): void {
  if (sim.status !== 'playing') return
  sim.time += dt
  sim.youPhase += TAU * sim.youFreq * dt + phaseInput * PHASE_RATE * dt
  sim.fishPhase += TAU * sim.fishFreq * dt + sim.config.drift * dt

  if (sim.config.jumpEvery > 0 && sim.time >= sim.nextJump) {
    sim.nextJump += sim.config.jumpEvery
    const options = FREQUENCIES.filter(
      (f) => f !== sim.fishFreq && f !== sim.youFreq && Math.abs(f - sim.fishFreq) <= 1,
    )
    // O peixe nunca salta justo para a frequência da linha: acertar é mérito do jogador.
    const pick = options.at(Math.floor(random() * options.length))
    if (pick !== undefined) sim.fishFreq = pick
  }

  const match = tuning(sim)
  const hold = holdTime(sim)
  if (match >= threshold(sim)) sim.progress = Math.min(1, sim.progress + dt / hold)
  else sim.progress = Math.max(0, sim.progress - (0.5 * dt) / hold)
  if (match < LOW && sim.time > GRACE) sim.tension = Math.min(1, sim.tension + TENSION_RISE * dt)
  else if (match >= HIGH) sim.tension = Math.max(0, sim.tension - TENSION_FALL * dt)

  if (sim.progress >= 1) sim.status = 'caught'
  else if (sim.tension >= 1) sim.status = 'escaped'
}

/** Valor da onda (-1 a 1) de uma fonte, `ago` segundos atrás. Serve para desenhar o osciloscópio. */
export function waveAt(phase: number, freq: number, ago: number): number {
  return Math.sin(phase - TAU * freq * ago)
}
