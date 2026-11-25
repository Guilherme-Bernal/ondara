export type SfxName =
  | 'step'
  | 'blip'
  | 'confirm'
  | 'open'
  | 'close'
  | 'door'
  | 'card'
  | 'gate'
  | 'measure'
  | 'correct'
  | 'wrong'
  | 'success'
  | 'fail'
  | 'unlock'
  | 'pause'

export type Wave = 'square' | 'triangle' | 'sine' | 'sawtooth' | 'noise'

/** Um som curto: uma onda (ou ruído) que vai de `from` a `to` Hz durante `dur` segundos. */
export interface SfxStep {
  readonly wave: Wave
  readonly from: number
  readonly to: number
  /** Atraso, em segundos, depois do início do efeito. */
  readonly start: number
  readonly dur: number
  readonly gain: number
}

export interface SfxDef {
  /** Se verdadeiro, o parâmetro `variant` muda um pouco o tom (6% por passo). */
  readonly varies?: boolean
  readonly steps: readonly SfxStep[]
}

const tone = (
  wave: Wave,
  from: number,
  to: number,
  start: number,
  dur: number,
  gain: number,
): SfxStep => ({ wave, from, to, start, dur, gain })

/** Notas (Hz) usadas nos efeitos em escala maior: C5 E5 G5 C6 E6. */
const C5 = 523.25
const E5 = 659.25
const G5 = 783.99
const C6 = 1046.5
const E6 = 1318.5

export const SFX: Readonly<Record<SfxName, SfxDef>> = {
  step: { varies: true, steps: [tone('noise', 700, 250, 0, 0.07, 0.22)] },
  blip: { varies: true, steps: [tone('square', 440, 440, 0, 0.04, 0.05)] },
  confirm: {
    steps: [tone('square', 660, 660, 0, 0.06, 0.07), tone('square', 880, 880, 0.06, 0.09, 0.07)],
  },
  open: { steps: [tone('triangle', 300, 620, 0, 0.14, 0.14)] },
  close: { steps: [tone('triangle', 620, 300, 0, 0.12, 0.12)] },
  door: {
    steps: [tone('noise', 600, 120, 0, 0.28, 0.2), tone('triangle', 130, 55, 0, 0.28, 0.2)],
  },
  card: {
    steps: [
      tone('sine', C6, C6, 0, 0.4, 0.1),
      tone('sine', E6, E6, 0.08, 0.4, 0.1),
      tone('sine', G5 * 2, G5 * 2, 0.16, 0.45, 0.1),
      tone('sine', C6 * 2, C6 * 2, 0.24, 0.6, 0.09),
    ],
  },
  gate: { steps: [tone('square', 440, 660, 0, 0.09, 0.08)] },
  measure: {
    steps: [tone('noise', 2400, 200, 0, 0.5, 0.18), tone('sine', 880, 110, 0, 0.5, 0.14)],
  },
  correct: {
    steps: [
      tone('square', C5, C5, 0, 0.09, 0.08),
      tone('square', E5, E5, 0.08, 0.09, 0.08),
      tone('square', G5, G5, 0.16, 0.18, 0.08),
    ],
  },
  wrong: {
    steps: [tone('square', 220, 160, 0, 0.12, 0.09), tone('square', 165, 110, 0.12, 0.2, 0.09)],
  },
  success: {
    steps: [
      tone('triangle', C5, C5, 0, 0.18, 0.16),
      tone('triangle', E5, E5, 0.14, 0.18, 0.16),
      tone('triangle', G5, G5, 0.28, 0.18, 0.16),
      tone('sine', C6, C6, 0.42, 0.7, 0.16),
    ],
  },
  fail: { steps: [tone('triangle', 330, 110, 0, 0.45, 0.16)] },
  unlock: {
    steps: [
      tone('sine', C5, C5, 0, 0.3, 0.14),
      tone('sine', E5, E5, 0.1, 0.3, 0.14),
      tone('sine', G5, G5, 0.2, 0.3, 0.14),
      tone('sine', C6, C6, 0.3, 0.3, 0.14),
      tone('sine', E6, E6, 0.4, 0.3, 0.14),
      tone('sine', C6 * 2, C6 * 2, 0.5, 0.9, 0.14),
    ],
  },
  pause: { steps: [tone('triangle', 420, 300, 0, 0.1, 0.12)] },
}
