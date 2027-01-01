/** Alcance publicado na nota da 14.2, em metros. */
export const MORTAR_MIN = 121, MORTAR_MAX = 700

/**
 * Metros para colocar no morteiro quando o alvo está `height` metros acima (ou abaixo, se negativo).
 * Supõe tiro sem resistência do ar, com alcance máximo a 45 graus. É um modelo, não um dado oficial.
 * Devolve null quando o alvo está além do que o tiro alcança.
 */
export function mortarSetting(distance: number, height: number): number | null {
  const M = MORTAR_MAX, d = M * M - 2 * M * height - distance * distance
  if (distance <= 0 || d < 0) return null
  const t = (M + Math.sqrt(d)) / distance
  return 2 * M * t / (1 + t * t)
}
export const inRange = (setting: number) => Math.round(setting) >= MORTAR_MIN && Math.round(setting) <= MORTAR_MAX
