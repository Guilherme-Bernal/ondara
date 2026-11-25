/**
 * Zoom inteiro que mais se aproxima de mostrar `targetTilesHigh` tiles na altura
 * da tela. Zoom inteiro mantém cada pixel da arte do mesmo tamanho na tela.
 */
export function integerZoom(
  viewportHeightPx: number,
  tilePx: number,
  targetTilesHigh: number,
): number {
  return Math.max(1, Math.round(viewportHeightPx / (targetTilesHigh * tilePx)))
}

/** Alinha uma coordenada do mundo à grade de pixels da tela, para a arte não tremer. */
export function snapToPixel(value: number, pixelsPerUnit: number): number {
  return Math.round(value * pixelsPerUnit) / pixelsPerUnit
}

/**
 * Centro da câmera em um eixo, sem mostrar o que está fora do mapa. Se o mapa
 * cabe inteiro na tela, ele fica centralizado.
 */
export function clampCamera(center: number, halfView: number, mapSize: number): number {
  if (mapSize <= halfView * 2) return mapSize / 2
  return Math.min(Math.max(center, halfView), mapSize - halfView)
}
