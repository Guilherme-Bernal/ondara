import { assertCardsExist, parseCards } from '@ondara/content'

import { dialogs } from '../dialog/dialogs'
import ptBr from './data/cards.pt-BR.json'

/** Cartas do jogo em português. Validadas ao carregar, junto com os diálogos que as dão. */
export const cards = parseCards(ptBr)
assertCardsExist(dialogs, cards)
