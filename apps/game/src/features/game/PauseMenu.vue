<script setup lang="ts">
import { audio } from '../audio'
import { useAudioStore } from '../audio/stores/audio'
import { useJournalStore } from '../journal/stores/journal'
import { useGameStore } from './stores/game'

const game = useGameStore()
const journal = useJournalStore()
const sound = useAudioStore()

function openJournal(): void {
  game.paused = false
  journal.toggle()
}
</script>

<template>
  <section
    class="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-md"
    role="dialog"
    aria-label="Menu de pausa"
  >
    <div class="pixel-box w-72 p-6 text-center font-mono">
      <h2 class="text-glow mb-5 text-xl font-bold tracking-widest">PAUSA</h2>
      <div class="flex flex-col gap-3">
        <button class="pixel-btn px-4 py-2 text-sm" autofocus @click="game.togglePause()">
          Continuar
        </button>
        <button class="pixel-btn px-4 py-2 text-sm" @click="openJournal()">Diário (J)</button>
        <button class="pixel-btn px-4 py-2 text-sm" @click="game.backToTitle()">
          Voltar ao título
        </button>
      </div>
      <div class="mt-5 flex flex-col gap-3 text-left text-xs">
        <label class="flex flex-col gap-1">
          <span class="text-slate-300">Música {{ Math.round(sound.musicVolume * 100) }}%</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            class="accent-aurora"
            :value="sound.musicVolume"
            @input="sound.setMusicVolume(Number(($event.target as HTMLInputElement).value))"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-slate-300">Efeitos {{ Math.round(sound.sfxVolume * 100) }}%</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            class="accent-aurora"
            :value="sound.sfxVolume"
            @input="sound.setSfxVolume(Number(($event.target as HTMLInputElement).value))"
            @change="audio.sfx('confirm')"
          />
        </label>
        <button class="pixel-btn px-3 py-1 text-xs" @click="sound.toggleMute()">
          {{ sound.muted ? 'Som desligado (M)' : 'Som ligado (M)' }}
        </button>
      </div>
      <p class="mt-4 font-sans text-xs text-slate-500">O jogo salva sozinho. Esc volta ao jogo.</p>
    </div>
  </section>
</template>
