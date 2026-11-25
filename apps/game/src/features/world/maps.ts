import { assertTriggerTargets, parseTiledMap, type WorldMap } from '@ondara/content'

import casaAprendizJson from './maps/casa-aprendiz.json'
import casaBitJson from './maps/casa-bit.json'
import casaFaseJson from './maps/casa-fase.json'
import casaJson from './maps/casa.json'
import casaMareJson from './maps/casa-mare.json'
import schrodingerJson from './maps/quarto-schrodinger.json'
import shannonJson from './maps/quarto-shannon.json'
import valeJson from './maps/vale.json'

/** Todos os mapas do jogo, por id. Validados ao carregar, junto com as portas entre eles. */
export const maps: ReadonlyMap<string, WorldMap> = new Map([
  ['casa-aprendiz', parseTiledMap(casaAprendizJson)],
  ['casa', parseTiledMap(casaJson)],
  ['vale', parseTiledMap(valeJson)],
  ['casa-fase', parseTiledMap(casaFaseJson)],
  ['casa-mare', parseTiledMap(casaMareJson)],
  ['casa-bit', parseTiledMap(casaBitJson)],
  ['quarto-schrodinger', parseTiledMap(schrodingerJson)],
  ['quarto-shannon', parseTiledMap(shannonJson)],
])
assertTriggerTargets(maps)

/** O jogo começa na casa do aprendiz. */
export const START_MAP = 'casa-aprendiz'

export function getMap(mapId: string): WorldMap {
  const map = maps.get(mapId)
  if (!map) throw new Error(`Mapa desconhecido: ${mapId}`)
  return map
}
