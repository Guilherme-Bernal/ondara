import { notesInWindow } from './sequencer'
import type { SfxName } from './sfx'
import { SONGS, type Song, type SongId } from './songs'
import { playNote, playSfx } from './voices'

/** Quanto tempo à frente (em segundos) as notas são agendadas. */
const LOOKAHEAD = 0.6
/** De quanto em quanto tempo o agendador confere se há notas novas. */
const TICK_MS = 120
/** Tempo (em segundos) da transição entre duas músicas. */
const FADE = 0.7
/**
 * Os efeitos são escritos em volume relativo e ficam baixos perto da música; este fator os
 * traz para um nível confortável (medido: bip de texto perto de -23 dBFS, porta perto de -7).
 */
const SFX_BOOST = 2.8
/** Efeitos iguais mais próximos que isto (em segundos) são ignorados. */
const MIN_GAP = 0.03

export interface Levels {
  /** Volume da música, de 0 a 1. */
  readonly music: number
  /** Volume dos efeitos, de 0 a 1. */
  readonly sfx: number
}

interface Playing {
  readonly id: SongId
  readonly song: Song
  readonly bus: GainNode
  readonly origin: number
  nextFrom: number
  readonly timer: ReturnType<typeof setInterval>
}

/**
 * Toca a música e os efeitos do jogo com Web Audio. O navegador só libera o som depois de um
 * toque ou tecla do jogador: antes de `unlock()` tudo fica guardado e nada soa.
 */
export class AudioEngine {
  private ctx: AudioContext | undefined
  private musicBus: GainNode | undefined
  private sfxBus: GainNode | undefined
  private current: Playing | undefined
  private wanted: SongId | undefined
  private levels: Levels = { music: 0.6, sfx: 0.8 }
  private readonly lastPlayed = new Map<SfxName, number>()
  private readonly listeners: (() => void)[] = []

  get unlocked(): boolean {
    return this.ctx !== undefined
  }

  /** Avisa quando o som for liberado pela primeira vez. */
  onUnlock(listener: () => void): void {
    this.listeners.push(listener)
  }

  /** Liga o som. Precisa ser chamado dentro de um toque, clique ou tecla do jogador. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (typeof AudioContext === 'undefined') return
    const ctx = new AudioContext({ latencyHint: 'interactive' })
    const master = ctx.createGain()
    master.gain.value = 0.9
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 12
    limiter.ratio.value = 6
    limiter.attack.value = 0.005
    limiter.release.value = 0.2
    master.connect(limiter).connect(ctx.destination)
    this.musicBus = ctx.createGain()
    this.sfxBus = ctx.createGain()
    this.musicBus.connect(master)
    this.sfxBus.connect(master)
    this.ctx = ctx
    this.applyLevels(true)
    void ctx.resume()
    document.addEventListener('visibilitychange', this.onVisibility)
    if (this.wanted !== undefined) this.startSong(this.wanted)
    for (const listener of this.listeners) listener()
  }

  /** Muda os volumes (de 0 a 1). */
  setLevels(levels: Levels): void {
    this.levels = levels
    this.applyLevels(false)
  }

  /** Toca a música `id` (ou silencia com `undefined`), com transição suave. */
  playMusic(id: SongId | undefined): void {
    this.wanted = id
    if (!this.ctx) return
    if (id === undefined) this.stopSong()
    else this.startSong(id)
  }

  /** Toca um efeito. `variant` muda o tom dos efeitos que variam; `delay` adia em segundos. */
  sfx(name: SfxName, variant = 0, delay = 0): void {
    const { ctx, sfxBus } = this
    if (!ctx || !sfxBus || ctx.state !== 'running') return
    const time = ctx.currentTime + delay
    const last = this.lastPlayed.get(name)
    if (last !== undefined && time - last < MIN_GAP) return
    this.lastPlayed.set(name, time)
    playSfx(ctx, sfxBus, name, time, variant)
  }

  dispose(): void {
    this.stopSong()
    document.removeEventListener('visibilitychange', this.onVisibility)
    void this.ctx?.close()
    this.ctx = undefined
    this.musicBus = undefined
    this.sfxBus = undefined
  }

  private applyLevels(instant: boolean): void {
    const { ctx, musicBus, sfxBus } = this
    if (!ctx || !musicBus || !sfxBus) return
    const smooth = instant ? 0.001 : 0.06
    musicBus.gain.setTargetAtTime(this.levels.music, ctx.currentTime, smooth)
    sfxBus.gain.setTargetAtTime(this.levels.sfx * SFX_BOOST, ctx.currentTime, smooth)
  }

  private startSong(id: SongId): void {
    const { ctx, musicBus } = this
    if (!ctx || !musicBus || this.current?.id === id) return
    this.stopSong()
    const song = SONGS[id]
    const bus = ctx.createGain()
    bus.gain.setValueAtTime(0.0001, ctx.currentTime)
    bus.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3)
    bus.connect(musicBus)
    const origin = ctx.currentTime + 0.1
    const playing: Playing = {
      id,
      song,
      bus,
      origin,
      nextFrom: origin,
      timer: setInterval(() => {
        this.schedule(playing)
      }, TICK_MS),
    }
    this.current = playing
    this.schedule(playing)
  }

  private stopSong(): void {
    const { ctx, current } = this
    if (!ctx || !current) return
    clearInterval(current.timer)
    current.bus.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3)
    // Depois da transição, solta o canal. As notas já agendadas somem junto com ele.
    setTimeout(() => {
      current.bus.disconnect()
    }, FADE * 3000)
    this.current = undefined
  }

  private schedule(playing: Playing): void {
    const { ctx } = this
    if (!ctx) return
    if (ctx.state !== 'running') return
    const to = Math.max(playing.nextFrom, ctx.currentTime + LOOKAHEAD)
    for (const note of notesInWindow(playing.song, playing.origin, playing.nextFrom, to)) {
      // Se o relógio andou além da nota (aba travada), pula em vez de tocar atrasada.
      if (note.time >= ctx.currentTime) playNote(ctx, playing.bus, note)
    }
    playing.nextFrom = to
  }

  private readonly onVisibility = (): void => {
    const { ctx } = this
    if (!ctx) return
    if (document.hidden) void ctx.suspend()
    else void ctx.resume()
  }
}
