import { createRng } from '@ondara/quantum'
import { describe, expect, it } from 'vitest'

import { LEVELS } from './levels'
import {
  createSim,
  frequencyHint,
  phaseGap,
  step,
  tune,
  tuning,
  waveAt,
  type FishConfig,
  type Sim,
} from './sim'

const DT = 1 / 60

/** Jogador de teste: iguala a frequência e depois gira a fase até a sintonia. */
function bot(sim: Sim, random: () => number): void {
  let cooldown = 0
  for (let frame = 0; frame < 60 * 90 && sim.status === 'playing'; frame++) {
    cooldown -= DT
    const hint = frequencyHint(sim)
    if (hint !== 0 && cooldown <= 0) {
      tune(sim, hint)
      cooldown = 0.25
    }
    const gap = phaseGap(sim)
    const input = hint !== 0 ? 0 : gap > 0.05 ? -1 : gap < -0.05 ? 1 : 0
    step(sim, DT, input, random)
  }
}

describe('simulação da pesca', () => {
  it('as ondas em fase têm sintonia máxima e em oposição, mínima', () => {
    const sim = createSim({ freq: 2, drift: 0, jumpEvery: 0, hold: 2, offset: 0 }, createRng(1))
    sim.fishPhase = 0
    sim.youPhase = 0
    expect(tuning(sim)).toBeCloseTo(1, 9)
    sim.youPhase = Math.PI
    expect(tuning(sim)).toBeCloseTo(0, 9)
    sim.youPhase = Math.PI / 2
    expect(tuning(sim)).toBeCloseTo(Math.SQRT1_2, 9)
  })

  it('a diferença de fase fica entre -π e π', () => {
    const sim = createSim({ freq: 2, drift: 0, jumpEvery: 0, hold: 2, offset: 0 }, createRng(1))
    for (const youPhase of [0, 7, -9, 100]) {
      sim.youPhase = youPhase
      expect(Math.abs(phaseGap(sim))).toBeLessThanOrEqual(Math.PI)
    }
  })

  it('a frequência da linha é limitada e tem dica de direção', () => {
    const sim = createSim({ freq: 3, drift: 0, jumpEvery: 0, hold: 2, offset: 1 }, createRng(1))
    expect(sim.youFreq).toBe(2)
    expect(frequencyHint(sim)).toBe(1)
    expect(tune(sim, 1)).toBe(true)
    expect(tune(sim, 1)).toBe(true)
    expect(sim.youFreq).toBe(3)
    expect(frequencyHint(sim)).toBe(0)
    sim.youFreq = 4
    expect(tune(sim, 1)).toBe(false)
    sim.youFreq = 1
    expect(tune(sim, -1)).toBe(false)
  })

  it('a onda do peixe vale o seno da fase e anda para trás no tempo', () => {
    expect(waveAt(Math.PI / 2, 2, 0)).toBeCloseTo(1, 9)
    expect(waveAt(0, 1, 0.25)).toBeCloseTo(-1, 9)
  })
})

describe('as etapas podem ser vencidas', () => {
  for (const level of LEVELS) {
    it(`${level.id}: um jogador atento pesca todos os peixes sem deixar escapar`, () => {
      for (const seed of [1, 2, 3, 4, 5]) {
        const random = createRng(seed)
        for (const config of level.fish(random)) {
          const sim = createSim(config, random)
          bot(sim, random)
          expect(sim.status, `${level.id} semente ${String(seed)}`).toBe('caught')
        }
      }
    })
  }

  it('apertar nada nunca pesca, em nenhuma etapa', () => {
    for (const level of LEVELS) {
      for (const seed of [1, 2, 3]) {
        const random = createRng(seed)
        for (const config of level.fish(random)) {
          const sim = createSim(config, random)
          for (let frame = 0; frame < 60 * 60 && sim.status === 'playing'; frame++) {
            step(sim, DT, 0, random)
          }
          expect(sim.status, `${level.id} semente ${String(seed)}`).not.toBe('caught')
        }
      }
    }
  })

  it('apertar teclas ao acaso quase nunca pesca', () => {
    let caught = 0
    let total = 0
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 6; seed++) {
        const random = createRng(seed * 7)
        for (const config of level.fish(random)) {
          const sim = createSim(config, random)
          for (let frame = 0; frame < 60 * 40 && sim.status === 'playing'; frame++) {
            if (frame % 20 === 0) tune(sim, random() < 0.5 ? 1 : -1)
            const roll = random()
            step(sim, DT, roll < 0.33 ? -1 : roll < 0.66 ? 1 : 0, random)
          }
          total++
          if (sim.status === 'caught') caught++
        }
      }
    }
    expect(caught / total).toBeLessThan(0.1)
  })

  it('cada fuga facilita o próximo peixe', () => {
    const config: FishConfig = { freq: 2, drift: 0.4, jumpEvery: 0, hold: 3, offset: 1 }
    const hard = createSim(config, createRng(1), 0)
    const easy = createSim(config, createRng(1), 3)
    expect(easy.assist).toBe(3)
    expect(createSim(config, createRng(1), 9).assist).toBe(3)
    hard.fishPhase = 0
    easy.fishPhase = 0
    hard.youFreq = 2
    easy.youFreq = 2
    hard.youPhase = 0.85
    easy.youPhase = 0.85
    for (let i = 0; i < 60 * 2 && hard.status === 'playing'; i++) {
      step(hard, DT, 0, createRng(1))
      step(easy, DT, 0, createRng(1))
    }
    expect(easy.progress).toBeGreaterThan(hard.progress)
  })

  it('uma linha mal ajustada acaba esticando e o peixe escapa', () => {
    const sim = createSim({ freq: 2, drift: 0, jumpEvery: 0, hold: 2, offset: 0 }, createRng(1))
    sim.fishPhase = 0
    sim.youPhase = Math.PI
    for (let i = 0; i < 60 * 30 && sim.status === 'playing'; i++) step(sim, DT, 0, createRng(2))
    expect(sim.status).toBe('escaped')
  })
})
