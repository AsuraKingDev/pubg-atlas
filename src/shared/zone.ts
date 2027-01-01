import type { ZoneMode } from './types'

export interface Leg { phase: number; kind: 'inicio' | 'espera' | 'fecha'; from: number; to: number }
/** Transforma esperas e fechamentos em trechos com começo e fim, em segundos de partida. */
export function zoneLegs(m: ZoneMode): Leg[] {
  let t = m.delay
  const legs: Leg[] = [{ phase: 0, kind: 'inicio', from: 0, to: t }]
  m.phases.forEach(([wait, shrink], i) => {
    legs.push({ phase: i + 1, kind: 'espera', from: t, to: t + wait }, { phase: i + 1, kind: 'fecha', from: t + wait, to: t + wait + shrink })
    t += wait + shrink
  })
  return legs
}
export const legAt = (legs: Leg[], t: number) => legs.find(l => t < l.to) ?? legs[legs.length - 1]
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`
