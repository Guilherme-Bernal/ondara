<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'

import { cards } from '../journal/cards'
import { useJournalStore } from '../journal/stores/journal'
import { useWalletStore } from '../wallet/stores/wallet'
import { STOCK } from './market'
import {
  CORRECT_FOR_COUPON,
  QUESTIONS_PER_CHALLENGE,
  useMarketStore,
  type Tab,
} from './stores/market'

const market = useMarketStore()
const wallet = useWalletStore()
const journal = useJournalStore()

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'loja', label: 'Cartas' },
  { id: 'palavras', label: 'Desafio de palavras' },
  { id: 'recompensas', label: 'Recompensas' },
]

const RARITY: Record<string, string> = { common: 'comum', rare: 'rara', legendary: 'lendária' }

const items = computed(() =>
  STOCK.map((item) => {
    const card = cards.get(item.card)
    return {
      id: item.card,
      name: card?.name ?? item.card,
      tagline: card?.tagline ?? '',
      rarity: RARITY[card?.rarity ?? 'common'] ?? 'comum',
      price: market.priceOf(item.card) ?? item.price,
      full: item.price,
      owned: journal.has(item.card),
    }
  }),
)

const speaker = computed(() => (market.question?.speaker === 'backus' ? 'Backus' : 'Erdős'))

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat) return
  if (event.code === 'Escape') {
    market.close()
  } else if (market.tab === 'palavras') {
    if (event.code.startsWith('Digit') && market.question) {
      market.answerQuestion(Number(event.code.slice(5)) - 1)
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault()
      if (market.questions.length === 0 || market.challengeDone) market.startChallenge()
      else market.nextQuestion()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <section
    class="fade-in absolute inset-0 z-20 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    role="dialog"
    aria-label="Mercadinho do Erdős e do Backus"
  >
    <div
      class="pixel-box flex max-h-full w-full max-w-4xl flex-col gap-4 overflow-y-auto p-5 font-mono md:p-6"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p class="text-aurora text-xs tracking-widest">MERCADINHO ANDARILHO</p>
          <h2 class="text-glow text-lg font-bold tracking-widest uppercase">Erdős &amp; Backus</h2>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <span class="text-amber-300">◈ {{ wallet.quantas }} quantas</span>
          <span
            v-if="market.coupon"
            class="border-2 border-emerald-500 px-2 py-0.5 text-xs text-emerald-300"
          >
            cupom −30%
          </span>
        </div>
      </div>

      <div class="flex flex-wrap gap-2" role="tablist">
        <button
          v-for="t in TABS"
          :key="t.id"
          role="tab"
          :aria-selected="market.tab === t.id"
          class="pixel-btn px-3 py-1 text-xs"
          :class="{ 'border-glow! bg-indigo-950!': market.tab === t.id }"
          @click="market.setTab(t.id)"
        >
          {{ t.label }}
        </button>
      </div>

      <div v-if="market.tab === 'loja'" class="flex flex-col gap-2">
        <p class="font-sans text-sm text-slate-300">
          O Backus cuida do caixa. Cada carta conta a história de alguém que existiu, e o preço
          segue a raridade. Faça o desafio de palavras para ganhar um cupom.
        </p>
        <ul class="grid gap-2 md:grid-cols-2">
          <li
            v-for="item in items"
            :key="item.id"
            class="flex items-center justify-between gap-3 border-2 border-slate-700 bg-black/40 p-3"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-bold text-slate-100">{{ item.name }}</p>
              <p class="truncate font-sans text-xs text-slate-400">{{ item.tagline }}</p>
              <p class="text-xs text-slate-500">{{ item.rarity }}</p>
            </div>
            <button
              class="pixel-btn shrink-0 px-3 py-2 text-xs"
              :disabled="item.owned"
              @click="market.buy(item.id)"
            >
              <template v-if="item.owned">Já tem</template>
              <template v-else>
                <span v-if="item.price < item.full" class="text-slate-500 line-through">{{
                  item.full
                }}</span>
                ◈ {{ item.price }}
              </template>
            </button>
          </li>
        </ul>
      </div>

      <div v-else-if="market.tab === 'palavras'" class="flex flex-col gap-3">
        <p class="font-sans text-sm text-slate-300">
          O Erdős tinha vocabulário próprio e o Backus só fala de computação antiga. Acerte
          {{ CORRECT_FOR_COUPON }} de {{ QUESTIONS_PER_CHALLENGE }} e ganhe um cupom de 30% na
          próxima compra.
        </p>
        <template v-if="market.questions.length === 0 || market.challengeDone">
          <p v-if="market.challengeDone" class="text-glow text-sm font-bold">
            Placar: {{ market.correct }} / {{ QUESTIONS_PER_CHALLENGE }}
          </p>
          <button class="pixel-btn self-start px-4 py-2 text-sm" @click="market.startChallenge()">
            {{ market.challengeDone ? 'Jogar de novo (Enter)' : 'Começar o desafio (Enter)' }}
          </button>
        </template>
        <template v-else-if="market.question">
          <p class="text-xs text-slate-400">
            Pergunta {{ market.questionIndex + 1 }} / {{ QUESTIONS_PER_CHALLENGE }} ·
            {{ speaker }} pergunta · Acertos: {{ market.correct }}
          </p>
          <p class="font-sans text-base text-slate-100">{{ market.question.prompt }}</p>
          <div class="grid gap-2 md:grid-cols-2">
            <button
              v-for="(option, i) in market.question.options"
              :key="option"
              class="pixel-btn px-3 py-2 text-left text-sm"
              :class="{
                'border-emerald-400! bg-emerald-950!':
                  market.chosen !== undefined && i === market.question.answer,
                'border-rose-400! bg-rose-950!':
                  market.chosen === i && i !== market.question.answer,
              }"
              :disabled="market.chosen !== undefined"
              @click="market.answerQuestion(i)"
            >
              {{ i + 1 }}. {{ option }}
            </button>
          </div>
          <button
            v-if="market.chosen !== undefined"
            class="pixel-btn self-end px-4 py-2 text-sm"
            @click="market.nextQuestion()"
          >
            {{
              market.questionIndex + 1 < QUESTIONS_PER_CHALLENGE
                ? 'Próxima (Enter)'
                : 'Ver placar (Enter)'
            }}
          </button>
        </template>
      </div>

      <div v-else class="flex flex-col gap-3">
        <p class="font-sans text-sm text-slate-300">
          O Erdős pagava recompensas por problemas difíceis. Aqui as contas são mais amigáveis, e
          cada uma paga em quantas na primeira vez que você acerta. Faltam {{ market.unsolved }}.
        </p>
        <ul class="flex flex-col gap-3">
          <li
            v-for="problem in market.bounties"
            :key="problem.id"
            class="border-2 border-slate-700 bg-black/40 p-3"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-sm font-bold text-slate-100">{{ problem.title }}</p>
              <span
                class="text-xs"
                :class="market.solved.includes(problem.id) ? 'text-emerald-300' : 'text-amber-300'"
              >
                {{
                  market.solved.includes(problem.id) ? 'resolvido' : `◈ ${String(problem.reward)}`
                }}
              </span>
            </div>
            <p class="my-2 font-sans text-sm text-slate-300">{{ problem.text }}</p>
            <div v-if="!market.solved.includes(problem.id)" class="flex flex-wrap gap-2">
              <button
                v-for="(option, i) in problem.options"
                :key="option"
                class="pixel-btn px-3 py-1 text-xs"
                @click="market.answerProblem(problem.id, i)"
              >
                {{ option }}
              </button>
            </div>
          </li>
        </ul>
      </div>

      <p
        v-if="market.message"
        class="font-sans text-sm leading-relaxed"
        :class="{
          'text-emerald-300': market.tone === 'good',
          'text-rose-300': market.tone === 'bad',
          'text-slate-200': market.tone === 'neutral',
        }"
      >
        {{ market.message }}
      </p>
      <p class="text-xs text-slate-500">Teclas 1 a 4 respondem · Enter segue · Esc sai</p>
    </div>
  </section>
</template>
