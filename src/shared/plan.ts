import type { MapMark, MapRoute } from './types'
import type { Pt } from './drop'

/** Desenhos em 24 x 24, usados no botão e no marcador do mapa. */
export const MARK_KINDS = {
  ponto: { name: 'Ponto', d: 'M12 7a5 5 0 1 0 0 10a5 5 0 0 0 0-10z' },
  pouso: { name: 'Pouso', d: 'M12 3v13M6 11l6 6 6-6M5 21h14' },
  loot: { name: 'Loot', d: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8' },
  posicao: { name: 'Posição', d: 'M12 3l7 3v5c0 5-3 8-7 10c-4-2-7-5-7-10V6z' },
  veiculo: { name: 'Veículo', d: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v3M17 16v3' },
  perigo: { name: 'Perigo', d: 'M12 4l9 16H3zM12 10v4M12 17v.5' },
} as const
export const ROUTE_KINDS = {
  pe: { name: 'A pé', dash: '1 9' }, carro: { name: 'De carro', dash: '' },
  agua: { name: 'Pela água', dash: '14 9' }, ar: { name: 'Pelo ar', dash: '20 8 2 8' },
} as const
export type MarkKind = keyof typeof MARK_KINDS
export type RouteKind = keyof typeof ROUTE_KINDS
export const MAX_POINTS = 100

const text = (x: unknown, max: number) => typeof x === 'string' ? x.slice(0, max) : ''
const id = (x: unknown) => typeof x === 'string' && /^[\w-]{4,60}$/.test(x)
const slug = (x: unknown) => typeof x === 'string' && /^[a-z-]{2,30}$/.test(x)
const pt = (p: any) => [p?.x, p?.y].every(n => typeof n === 'number' && n >= 0 && n <= 1)
const when = (x: unknown) => typeof x === 'string' && !isNaN(Date.parse(x)) ? x : new Date().toISOString()

/** Devolvem null quando o dado não serve: valem para a tela, para o IPC e para arquivos importados. */
export function cleanMark(m: any): MapMark | null {
  if (!id(m?.id) || !slug(m.map) || !Object.hasOwn(MARK_KINDS, m.kind) || !pt(m)) return null
  return { id: m.id, map: m.map, kind: m.kind, x: m.x, y: m.y, name: text(m.name, 80), note: text(m.note, 1000), at: when(m.at) }
}
export function cleanRoute(r: any): MapRoute | null {
  if (!id(r?.id) || !slug(r.map) || !Object.hasOwn(ROUTE_KINDS, r.kind) || !Array.isArray(r.points)) return null
  if (r.points.length < 2 || r.points.length > MAX_POINTS || !r.points.every(pt)) return null
  return { id: r.id, map: r.map, kind: r.kind, points: r.points.map((p: Pt) => ({ x: p.x, y: p.y })), name: text(r.name, 80), note: text(r.note, 1000), at: when(r.at) }
}
/** Distância em metros, em linha reta. */
export const meters = (a: Pt, b: Pt, extentCm: number) => Math.hypot(a.x - b.x, a.y - b.y) * extentCm / 100
export const routeMeters = (p: Pt[], extentCm: number) => p.slice(1).reduce((s, q, i) => s + meters(p[i], q, extentCm), 0)
/** Rumo da bússola do jogo: 0 é norte e cresce para leste. */
export const bearing = (a: Pt, b: Pt) => (Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI + 360) % 360
const WIND = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste']
export const wind = (deg: number) => WIND[Math.round(deg / 45) % 8]

/** Corrida sem arma na mão, em m/s (teste da comunidade), e uma média de carro escolhida pelo Atlas, 60 km/h. */
export const FOOT_MS = 6.3, CAR_MS = 60 / 3.6
