import { damageAt } from './blast'

export type HitZone = 'cabeca' | 'pescoco' | 'peito' | 'tronco' | 'quadril' | 'membro' | 'canela' | 'mao'
/** Ponto da curva: [metros, parte do dano]. Com quatro valores, a curva até o próximo é cúbica: [m, parte, inclinação ao sair, inclinação ao chegar]. */
export type Fall = [number, number] | [number, number, number, number]
export interface Gun { cls: string; damage: number; pellets: number; rpm: number | null; mag: number | null; reload: number; falloff: Fall[]; velocity: [number, number][]; recoil: { v: number; h: number; max: number | null } | null }
export interface ZoneDef { id: HitZone; name: string; armor: 'capacete' | 'colete' | null; cls: Record<string, number>; bone: number }
export interface Ballistics { version: string; checkedAt: string; consultedAt: string; hp: number; armor: number[]; zones: ZoneDef[]; guns: Record<string, Gun> }

/** Quanto do dano sobra na distância. */
export function falloff(c: Fall[], m: number) {
  if (!c.length || m <= c[0][0]) return c[0]?.[1] ?? 1
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i]; if (m > b[0]) continue
    const len = b[0] - a[0], p = (m - a[0]) / len
    if (a.length === 2) return a[1] + (b[1] - a[1]) * p
    const p2 = p * p, p3 = p2 * p
    return (2 * p3 - 3 * p2 + 1) * a[1] + (p3 - 2 * p2 + p) * a[2] * len + (3 * p2 - 2 * p3) * b[1] + (p3 - p2) * (b[3] ?? 0) * len
  }
  return c[c.length - 1][1]
}
export interface Aim { zone: HitZone; vest: number; helmet: number; m: number }
export interface Shot { damage: number; hits: number; /** Segundos do primeiro ao último tiro; null sem cadência publicada. */ ttk: number | null; reload: boolean }
/** `hits` é Infinity quando a arma não causa dano nesta distância. */
export function shoot(b: Ballistics, g: Gun, a: Aim): Shot {
  const z = b.zones.find(x => x.id === a.zone)!, level = z.armor === 'capacete' ? a.helmet : z.armor === 'colete' ? a.vest : 0
  const damage = g.damage * z.bone * z.cls[g.cls] * falloff(g.falloff, a.m) * (1 - b.armor[level]) * g.pellets
  const hits = damage > 0 ? Math.ceil(b.hp / damage - 1e-9) : Infinity
  return { damage, hits, ttk: hits === 1 ? 0 : g.rpm && isFinite(hits) ? (hits - 1) * 60 / g.rpm : null, reload: !!g.mag && isFinite(hits) && hits > g.mag }
}
/** Segundos de voo da bala, somando trechos de até 5 m. Null sem velocidade publicada para a distância toda. */
export function flight(g: Gun, m: number) {
  const v = g.velocity; if (!v.length || m > v[v.length - 1][0]) return null
  const n = Math.max(1, Math.ceil(m / 5)), dx = m / n; let t = 0
  for (let i = 0; i < n; i++) t += dx / damageAt(v, (i + .5) * dx)
  return t
}
