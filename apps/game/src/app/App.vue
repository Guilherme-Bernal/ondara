<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

import { audio } from '../features/audio'
import { useAudioDirector } from '../features/audio/director'
import { useAudioStore } from '../features/audio/stores/audio'
import BinaryPanel from '../features/binary/BinaryPanel.vue'
import { useBinaryStore } from '../features/binary/stores/binary'
import CoinPanel from '../features/coin/CoinPanel.vue'
import { useCoinStore } from '../features/coin/stores/coin'
import MarketPanel from '../features/market/MarketPanel.vue'
import { useMarketStore } from '../features/market/stores/market'
import GardenPanel from '../features/garden/GardenPanel.vue'
import { useGardenStore } from '../features/garden/stores/garden'
import FishingPanel from '../features/fishing/FishingPanel.vue'
import { useFishingStore } from '../features/fishing/stores/fishing'
import DialogBox from '../features/dialog/DialogBox.vue'
import { useDialogStore } from '../features/dialog/stores/dialog'
import PauseMenu from '../features/game/PauseMenu.vue'
import { useGameStore } from '../features/game/stores/game'
import CardToast from '../features/journal/CardToast.vue'
import JournalPanel from '../features/journal/JournalPanel.vue'
import { useJournalStore } from '../features/journal/stores/journal'
import LabPanel from '../features/lab/LabPanel.vue'
import { useLabStore } from '../features/lab/stores/lab'
import MiniMap from '../features/minimap/MiniMap.vue'
import ChapterEnd from '../features/quest/ChapterEnd.vue'
import ObjectiveHud from '../features/quest/ObjectiveHud.vue'
import { useQuestStore } from '../features/quest/stores/quest'
import { useWalletStore } from '../features/wallet/stores/wallet'
import GameCanvas from '../features/world/GameCanvas.vue'
import { useWorldStore } from '../features/world/stores/world'

const game = useGameStore()
const dialog = useDialogStore()
const journal = useJournalStore()
const lab = useLabStore()
const binary = useBinaryStore()
const coin = useCoinStore()
const fishing = useFishingStore()
const garden = useGardenStore()
const market = useMarketStore()
const wallet = useWalletStore()
const sound = useAudioStore()
useAudioDirector()
const quest = useQuestStore()
const world = useWorldStore()

/** Alguma tela por cima do jogo já cuida da tecla Esc. */
const overlayOpen = (): boolean =>
  dialog.isOpen ||
  journal.isOpen ||
  lab.isOpen ||
  binary.isOpen ||
  coin.isOpen ||
  fishing.isOpen ||
  garden.isOpen ||
  market.isOpen ||
  quest.ending

function newGame(): void {
  world.newGame()
  journal.clear()
  lab.clearProgress()
  binary.clearProgress()
  coin.clearProgress()
  fishing.clearProgress()
  garden.clearProgress()
  market.clearProgress()
  wallet.clear()
  quest.clear()
  game.start()
}

/** Esc (fase de captura, antes das telas que o usam para fechar) abre e fecha a pausa. */
function onEscape(event: KeyboardEvent): void {
  if (event.code !== 'Escape' || event.repeat || game.phase !== 'playing') return
  if (!overlayOpen()) game.togglePause()
}

/** O navegador só libera o som depois de um clique ou tecla do jogador. */
function unlockSound(): void {
  audio.unlock()
  if (audio.unlocked) {
    window.removeEventListener('pointerdown', unlockSound, true)
    window.removeEventListener('keydown', unlockSound, true)
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.code === 'KeyM' && !event.repeat) sound.toggleMute()
  if (
    event.code === 'KeyJ' &&
    !event.repeat &&
    game.phase === 'playing' &&
    !game.paused &&
    !dialog.isOpen &&
    !lab.isOpen &&
    !binary.isOpen &&
    !coin.isOpen &&
    !fishing.isOpen &&
    !garden.isOpen &&
    !market.isOpen &&
    !quest.ending
  ) {
    journal.toggle()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onEscape, true)
  window.addEventListener('pointerdown', unlockSound, true)
  window.addEventListener('keydown', unlockSound, true)
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onEscape, true)
  window.removeEventListener('pointerdown', unlockSound, true)
  window.removeEventListener('keydown', unlockSound, true)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <main class="relative flex h-full flex-col items-center justify-center gap-8 overflow-hidden">
    <template v-if="game.phase === 'title'">
      <h1 class="text-glow text-6xl font-bold tracking-widest">ONDARA</h1>
      <p class="text-aurora">Um mundo em superposição.</p>
      <!-- Só fica invisível (não some), para os botões não mudarem de lugar no meio do clique. -->
      <p class="font-mono text-xs text-slate-500" :class="{ invisible: sound.unlocked }">
        Clique ou aperte uma tecla para ligar o som · M silencia
      </p>
      <div class="flex flex-col gap-3">
        <button
          class="bg-aurora rounded px-8 py-3 font-semibold text-white hover:brightness-110"
          @click="game.start()"
        >
          {{ world.hasSave ? 'Continuar' : 'Começar' }}
        </button>
        <button
          v-if="world.hasSave"
          class="rounded border border-slate-600 px-8 py-2 text-sm text-slate-300 hover:bg-white/10"
          @click="newGame()"
        >
          Novo jogo
        </button>
      </div>
    </template>
    <template v-else>
      <GameCanvas :key="world.mapId" />
      <ObjectiveHud />
      <DialogBox v-if="dialog.isOpen" />
      <JournalPanel v-if="journal.isOpen" />
      <LabPanel v-if="lab.isOpen" />
      <BinaryPanel v-if="binary.isOpen" />
      <CoinPanel v-if="coin.isOpen" />
      <FishingPanel v-if="fishing.isOpen" />
      <GardenPanel v-if="garden.isOpen" />
      <MarketPanel v-if="market.isOpen" />
      <MiniMap v-if="journal.has('abaco-de-bits')" />
      <ChapterEnd v-if="quest.ending" />
      <PauseMenu v-if="game.paused" />
      <CardToast />
      <div class="absolute top-4 left-4 z-10 flex gap-2">
        <button class="rounded bg-black/50 px-3 py-1 text-sm" @click="game.togglePause()">
          Menu (Esc)
        </button>
        <button class="rounded bg-black/50 px-3 py-1 text-sm" @click="journal.toggle()">
          Diário (J)
        </button>
        <span
          v-if="journal.has('bit') || wallet.quantas > 0"
          class="rounded bg-black/50 px-3 py-1 text-sm text-amber-300"
          title="Quantas, a moeda do Vale"
        >
          ◈ {{ wallet.quantas }}
        </span>
      </div>
    </template>
  </main>
</template>
