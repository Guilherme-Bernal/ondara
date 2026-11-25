import { z } from 'zod'

import { tiledMapSchema } from './tiled'

/** Um NPC colocado no mapa. A posição é em tiles. */
export interface NpcSpawn {
  readonly name: string
  readonly x: number
  readonly y: number
  /** Id do diálogo que o NPC fala (ver `parseDialogs`). */
  readonly dialog: string
}

/** Um mapa pronto para o jogo, já validado e sem detalhes do Tiled. */
export interface WorldMap {
  readonly width: number
  readonly height: number
  /** Tiles em ordem de linha, de cima para baixo. Os valores são ids de tile (0, 1, 2...). */
  readonly tiles: readonly number[]
  /** Posição inicial do herói, em tiles. */
  readonly spawn: { readonly x: number; readonly y: number }
  readonly npcs: readonly NpcSpawn[]
}

export class MapError extends Error {
  override readonly name = 'MapError'
}

const GROUND_LAYER = 'ground'
const OBJECT_LAYER = 'objects'
const SPAWN_NAME = 'spawn'
const NPC_TYPE = 'npc'

/** Valida um JSON exportado pelo Tiled e converte para `WorldMap`. Lança `MapError` se algo estiver errado. */
export function parseTiledMap(input: unknown): WorldMap {
  const result = tiledMapSchema.safeParse(input)
  if (!result.success) throw new MapError(`Mapa inválido:\n${z.prettifyError(result.error)}`)
  const map = result.data

  const ground = map.layers.find(
    (layer) => layer.type === 'tilelayer' && layer.name === GROUND_LAYER,
  )
  if (ground?.type !== 'tilelayer') throw new MapError(`Falta a camada de tiles "${GROUND_LAYER}".`)
  if (ground.width !== map.width || ground.height !== map.height) {
    throw new MapError('A camada "ground" tem tamanho diferente do mapa.')
  }
  if (ground.data.length !== map.width * map.height) {
    throw new MapError(`A camada "ground" deveria ter ${String(map.width * map.height)} tiles.`)
  }

  const firstGid = Math.min(...map.tilesets.map((tileset) => tileset.firstgid))
  const tiles = ground.data.map((gid, index) => {
    if (gid < firstGid) {
      throw new MapError(
        `Tile vazio na posição ${String(index % map.width)},${String(Math.floor(index / map.width))}.`,
      )
    }
    return gid - firstGid
  })

  const objects = map.layers.find(
    (layer) => layer.type === 'objectgroup' && layer.name === OBJECT_LAYER,
  )
  const spawn =
    objects?.type === 'objectgroup' ? objects.objects.find((o) => o.name === SPAWN_NAME) : undefined
  if (!spawn) throw new MapError(`Falta o objeto "${SPAWN_NAME}" na camada "${OBJECT_LAYER}".`)

  const npcs = (objects?.type === 'objectgroup' ? objects.objects : [])
    .filter((o) => o.type === NPC_TYPE)
    .map((o): NpcSpawn => {
      const dialog = o.properties.find((property) => property.name === 'dialog')?.value
      if (typeof dialog !== 'string' || dialog === '') {
        throw new MapError(`O NPC "${o.name}" precisa da propriedade de texto "dialog".`)
      }
      return { name: o.name, x: o.x / map.tilewidth, y: o.y / map.tileheight, dialog }
    })

  return {
    width: map.width,
    height: map.height,
    tiles,
    spawn: { x: spawn.x / map.tilewidth, y: spawn.y / map.tileheight },
    npcs,
  }
}
