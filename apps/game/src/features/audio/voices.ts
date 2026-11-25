import { frequencyOf } from './notes'
import type { ScheduledNote } from './sequencer'
import type { SfxName } from './sfx'
import { SFX, type SfxStep } from './sfx'

/** Silêncio quase total: as rampas exponenciais não chegam a zero. */
const FLOOR = 0.0001

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>()

/** Um segundo de ruído branco, criado uma vez por contexto. */
function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noiseBuffers.set(ctx, buffer)
  }
  return buffer
}

interface Envelope {
  readonly attack: number
  /** Quanto tempo o volume fica no máximo antes de descer. */
  readonly hold: number
  readonly release: number
}

/** Cria o volume da nota (sobe, segura, desce) ligado a `out`. Devolve o nó e quando termina. */
function envelope(
  ctx: BaseAudioContext,
  out: AudioNode,
  time: number,
  peak: number,
  { attack, hold, release }: Envelope,
): { node: GainNode; end: number } {
  const node = ctx.createGain()
  const top = time + attack
  const fall = top + hold
  node.gain.setValueAtTime(FLOOR, time)
  node.gain.exponentialRampToValueAtTime(Math.max(peak, FLOOR), top)
  node.gain.setValueAtTime(Math.max(peak, FLOOR), fall)
  node.gain.exponentialRampToValueAtTime(FLOOR, fall + release)
  node.connect(out)
  return { node, end: fall + release }
}

function oscillator(
  ctx: BaseAudioContext,
  type: OscillatorType,
  frequency: number,
  detune = 0,
): OscillatorNode {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.value = frequency
  osc.detune.value = detune
  return osc
}

/** Liga a fonte ao destino e a faz tocar de `time` até `end`, soltando os nós no fim. */
function run(
  sources: readonly AudioScheduledSourceNode[],
  time: number,
  end: number,
  cleanup: readonly AudioNode[],
): void {
  for (const source of sources) {
    source.start(time)
    source.stop(end + 0.05)
  }
  const last = sources.at(-1)
  if (last) {
    last.onended = () => {
      for (const node of cleanup) node.disconnect()
    }
  }
}

function filter(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
): BiquadFilterNode {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  return node
}

type VoiceFn = (
  ctx: BaseAudioContext,
  out: AudioNode,
  time: number,
  frequency: number,
  duration: number,
  peak: number,
) => void

const VOICES: Readonly<Record<ScheduledNote['voice'], VoiceFn>> = {
  /** Onda quadrada suavizada: melodia de videogame. */
  lead(ctx, out, time, frequency, duration, peak) {
    const osc = oscillator(ctx, 'square', frequency)
    const low = filter(ctx, 'lowpass', 2600, 0.5)
    const env = envelope(ctx, out, time, peak, {
      attack: 0.012,
      hold: duration * 0.85,
      release: 0.09,
    })
    osc.connect(low).connect(env.node)
    run([osc], time, env.end, [osc, low, env.node])
  },
  /** Onda triangular: baixo redondo. */
  tri(ctx, out, time, frequency, duration, peak) {
    const osc = oscillator(ctx, 'triangle', frequency)
    const env = envelope(ctx, out, time, peak, {
      attack: 0.012,
      hold: duration * 0.8,
      release: 0.12,
    })
    osc.connect(env.node)
    run([osc], time, env.end, [osc, env.node])
  },
  /** Duas serras levemente desafinadas, abafadas: cama sonora. */
  pad(ctx, out, time, frequency, duration, peak) {
    const a = oscillator(ctx, 'sawtooth', frequency, -7)
    const b = oscillator(ctx, 'sawtooth', frequency, 7)
    const low = filter(ctx, 'lowpass', 1100, 0.4)
    const env = envelope(ctx, out, time, peak, { attack: 0.35, hold: duration, release: 0.8 })
    a.connect(low)
    b.connect(low)
    low.connect(env.node)
    run([a, b], time, env.end, [a, b, low, env.node])
  },
  /** Seno com harmônicos de sino, decaindo devagar. */
  bell(ctx, out, time, frequency, _duration, peak) {
    const env = envelope(ctx, out, time, peak, { attack: 0.006, hold: 0.02, release: 1.5 })
    const partials: readonly (readonly [number, number])[] = [
      [1, 1],
      [2.76, 0.22],
      [5.4, 0.08],
    ]
    const parts = partials.map(([ratio, level]) => {
      const osc = oscillator(ctx, 'sine', frequency * ratio)
      const gain = ctx.createGain()
      gain.gain.value = level
      osc.connect(gain).connect(env.node)
      return { osc, gain }
    })
    run(
      parts.map((part) => part.osc),
      time,
      env.end,
      [...parts.flatMap((part) => [part.osc, part.gain]), env.node],
    )
  },
  /** Nota curta e seca. */
  pluck(ctx, out, time, frequency, _duration, peak) {
    const a = oscillator(ctx, 'triangle', frequency)
    const b = oscillator(ctx, 'square', frequency)
    const mix = ctx.createGain()
    mix.gain.value = 0.35
    const low = filter(ctx, 'lowpass', 1800, 0.6)
    const env = envelope(ctx, out, time, peak, { attack: 0.004, hold: 0.01, release: 0.28 })
    a.connect(low)
    b.connect(mix).connect(low)
    low.connect(env.node)
    run([a, b], time, env.end, [a, b, mix, low, env.node])
  },
  /** Chimbal: ruído agudo bem curto. */
  hat(ctx, out, time, _frequency, _duration, peak) {
    const source = ctx.createBufferSource()
    source.buffer = noise(ctx)
    const high = filter(ctx, 'highpass', 7000)
    const env = envelope(ctx, out, time, peak, { attack: 0.002, hold: 0.005, release: 0.05 })
    source.connect(high).connect(env.node)
    run([source], time, env.end, [source, high, env.node])
  },
  /** Caixa: ruído médio mais um toque de tom. */
  snare(ctx, out, time, _frequency, _duration, peak) {
    const source = ctx.createBufferSource()
    source.buffer = noise(ctx)
    const band = filter(ctx, 'bandpass', 1800, 0.8)
    const body = oscillator(ctx, 'triangle', 190)
    const env = envelope(ctx, out, time, peak, { attack: 0.002, hold: 0.01, release: 0.13 })
    source.connect(band).connect(env.node)
    body.connect(env.node)
    run([source, body], time, env.end, [source, body, band, env.node])
  },
  /** Bumbo: seno que cai rápido de agudo para grave. */
  kick(ctx, out, time, _frequency, _duration, peak) {
    const osc = oscillator(ctx, 'sine', 140)
    osc.frequency.setValueAtTime(140, time)
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.1)
    const env = envelope(ctx, out, time, peak, { attack: 0.003, hold: 0.02, release: 0.2 })
    osc.connect(env.node)
    run([osc], time, env.end, [osc, env.node])
  },
}

/** Toca uma nota agendada da música em `out`. */
export function playNote(ctx: BaseAudioContext, out: AudioNode, note: ScheduledNote): void {
  VOICES[note.voice](ctx, out, note.time, frequencyOf(note.midi), note.duration, note.gain)
}

/** Passo do efeito: uma onda (ou ruído) deslizando de `from` até `to`. */
function playStep(
  ctx: BaseAudioContext,
  out: AudioNode,
  origin: number,
  step: SfxStep,
  pitch: number,
): void {
  const time = origin + step.start
  const end = time + step.dur
  const env = envelope(ctx, out, time, step.gain, {
    attack: 0.004,
    hold: Math.max(0, step.dur * 0.2 - 0.004),
    release: step.dur * 0.8,
  })
  if (step.wave === 'noise') {
    const source = ctx.createBufferSource()
    source.buffer = noise(ctx)
    const band = filter(ctx, 'bandpass', step.from * pitch, 1.1)
    band.frequency.setValueAtTime(step.from * pitch, time)
    band.frequency.exponentialRampToValueAtTime(step.to * pitch, end)
    source.connect(band).connect(env.node)
    run([source], time, env.end, [source, band, env.node])
  } else {
    const osc = oscillator(ctx, step.wave, step.from * pitch)
    osc.frequency.setValueAtTime(step.from * pitch, time)
    osc.frequency.exponentialRampToValueAtTime(step.to * pitch, end)
    osc.connect(env.node)
    run([osc], time, env.end, [osc, env.node])
  }
}

/** Toca um efeito sonoro começando em `time`. `variant` muda o tom dos efeitos que variam. */
export function playSfx(
  ctx: BaseAudioContext,
  out: AudioNode,
  name: SfxName,
  time: number,
  variant = 0,
): void {
  const def = SFX[name]
  const pitch = def.varies === true ? 1 + 0.06 * (((variant % 6) + 6) % 6) : 1
  for (const step of def.steps) playStep(ctx, out, time, step, pitch)
}
