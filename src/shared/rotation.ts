import type { Rotation } from './types'

export interface CurrentRotation { maps: string[]; week: number; from: Date; until: Date; status: 'atual' | 'vencido' | 'futuro' }

const WEEK = 7 * 864e5
/** Semana vigente do calendário oficial. Depois da última semana, informa que o calendário venceu em vez de repetir dados. */
export function currentRotation(r: Rotation, region: string, now = new Date()): CurrentRotation | null {
  const weeks = r.regions[region]
  if (!weeks) return null
  const starts = r.starts.map(s => new Date(s))
  const t = now.getTime()
  let i = -1
  starts.forEach((s, n) => { if (s.getTime() <= t) i = n })
  if (i < 0) return { maps: weeks[0], week: 1, from: starts[0], until: starts[1], status: 'futuro' }
  const until = starts[i + 1] ?? new Date(starts[i].getTime() + WEEK)
  return { maps: weeks[i], week: i + 1, from: starts[i], until, status: t < until.getTime() ? 'atual' : 'vencido' }
}
