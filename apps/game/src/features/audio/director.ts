import { computed, watch } from 'vue'

import { useBinaryStore } from '../binary/stores/binary'
import { useCoinStore } from '../coin/stores/coin'
import { useFishingStore } from '../fishing/stores/fishing'
import { useGardenStore } from '../garden/stores/garden'
import { useMarketStore } from '../market/stores/market'
import { useWalletStore } from '../wallet/stores/wallet'
import { useDialogStore } from '../dialog/stores/dialog'
import { useGameStore } from '../game/stores/game'
import { useJournalStore } from '../journal/stores/journal'
import { useLabStore } from '../lab/stores/lab'
import { useQuestStore } from '../quest/stores/quest'
import { useWorldStore } from '../world/stores/world'
import { audio } from './index'
import type { SongId } from './songs'
import { useAudioStore } from './stores/audio'

export interface SceneState {
  readonly phase: 'title' | 'playing'
  readonly mapId: string
  readonly labOpen: boolean
  readonly binaryOpen: boolean
  readonly ending: boolean
}

/** Qual música combina com o que está na tela. */
export function themeFor(scene: SceneState): SongId {
  if (scene.phase === 'title') return 'title'
  if (scene.ending) return 'ending'
  if (scene.labOpen) return 'lab'
  if (scene.binaryOpen) return 'binary'
  return scene.mapId === 'vale' ? 'vale' : 'house'
}

/** Tempo (em segundos) entre a medição e o resultado no laboratório. */
const MEASURE_DELAY = 0.45

/**
 * Liga o som ao que acontece no jogo: escolhe a música pela cena e toca os efeitos quando o
 * estado muda. Chame uma vez, no componente raiz.
 */
export function useAudioDirector(): void {
  const settings = useAudioStore()
  const game = useGameStore()
  const world = useWorldStore()
  const lab = useLabStore()
  const binary = useBinaryStore()
  const coin = useCoinStore()
  const fishing = useFishingStore()
  const garden = useGardenStore()
  const market = useMarketStore()
  const wallet = useWalletStore()
  const quest = useQuestStore()
  const dialog = useDialogStore()
  const journal = useJournalStore()

  const theme = computed(() =>
    themeFor({
      phase: game.phase,
      mapId: world.mapId,
      labOpen: lab.isOpen,
      binaryOpen: binary.isOpen,
      ending: quest.ending,
    }),
  )
  watch(
    theme,
    (id) => {
      audio.playMusic(id)
    },
    { immediate: true },
  )
  watch(
    () => game.paused,
    (paused) => {
      settings.ducked = paused
      audio.sfx('pause')
    },
  )

  watch(
    () => dialog.line,
    (line) => {
      if (line !== undefined) audio.sfx('confirm')
    },
  )
  watch(
    () => journal.lastCollected,
    (card) => {
      if (card !== undefined) audio.sfx('card')
    },
  )
  watch(
    () => journal.has('abaco-de-bits'),
    (has) => {
      if (has) audio.sfx('unlock', 0, 0.5)
    },
  )
  watch(
    () => world.mapId,
    () => {
      audio.sfx('door')
    },
  )
  for (const panel of [
    () => lab.isOpen,
    () => binary.isOpen,
    () => coin.isOpen,
    () => fishing.isOpen,
    () => garden.isOpen,
    () => market.isOpen,
    () => journal.isOpen,
  ]) {
    watch(panel, (open) => {
      audio.sfx(open ? 'open' : 'close')
    })
  }

  watch(
    () => lab.applied.length,
    (now, before) => {
      audio.sfx(now > before ? 'gate' : 'close')
    },
  )
  watch(
    () => lab.opening,
    (opening) => {
      if (!opening) return
      audio.sfx('measure')
      audio.sfx(opening.success ? 'success' : 'fail', 0, MEASURE_DELAY)
    },
  )
  watch(
    () => coin.tick,
    () => {
      if (coin.tone === 'good') audio.sfx('correct')
      else if (coin.tone === 'bad') audio.sfx('wrong')
    },
  )
  watch(
    () => fishing.tick,
    () => {
      if (fishing.tone === 'good') audio.sfx('correct')
      else if (fishing.tone === 'bad') audio.sfx('wrong')
    },
  )
  watch(
    () => garden.tick,
    () => {
      if (garden.tone === 'good') audio.sfx('correct')
      else if (garden.tone === 'bad') audio.sfx('wrong')
    },
  )
  watch(
    () => market.tick,
    () => {
      if (market.tone === 'good') audio.sfx('correct')
      else if (market.tone === 'bad') audio.sfx('wrong')
    },
  )
  watch(
    () => wallet.gainTick,
    () => {
      audio.sfx('unlock', 0, 0.2)
    },
  )
  watch(
    () => binary.tick,
    () => {
      if (binary.tone === 'good') audio.sfx('correct')
      else if (binary.tone === 'bad') audio.sfx('wrong')
    },
  )
}
