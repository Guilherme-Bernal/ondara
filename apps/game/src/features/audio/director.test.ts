import { describe, expect, it } from 'vitest'

import { themeFor, type SceneState } from './director'

const SCENE: SceneState = {
  phase: 'playing',
  mapId: 'vale',
  labOpen: false,
  binaryOpen: false,
  ending: false,
}

describe('themeFor', () => {
  it('escolhe a música pela cena', () => {
    expect(themeFor({ ...SCENE, phase: 'title' })).toBe('title')
    expect(themeFor(SCENE)).toBe('vale')
    expect(themeFor({ ...SCENE, mapId: 'casa-fase' })).toBe('house')
    expect(themeFor({ ...SCENE, labOpen: true })).toBe('lab')
    expect(themeFor({ ...SCENE, binaryOpen: true })).toBe('binary')
  })

  it('o fim de capítulo e o título vencem o resto', () => {
    expect(themeFor({ ...SCENE, ending: true, labOpen: true })).toBe('ending')
    expect(themeFor({ ...SCENE, phase: 'title', ending: true })).toBe('title')
  })
})
