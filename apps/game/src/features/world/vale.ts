import { parseTiledMap } from '@ondara/content'

import valeJson from './maps/vale.json'

/** Mapa do Vale, editável no Tiled (maps/vale.json). Validado ao carregar. */
export const vale = parseTiledMap(valeJson)
