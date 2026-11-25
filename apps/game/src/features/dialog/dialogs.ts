import { parseDialogs } from '@ondara/content'

import ptBr from './data/pt-BR.json'

/** Diálogos do jogo em português. Validados ao carregar. */
export const dialogs = parseDialogs(ptBr)
