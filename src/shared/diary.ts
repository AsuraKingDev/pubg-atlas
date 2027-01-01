import type { ZoneMode } from './types'
import { gamePoints, LOBBY } from './points'
import { legAt, zoneLegs } from './zone'

export const MATCH_KINDS = { minha: 'Minha partida', scrim: 'Scrim', pro: 'Partida oficial' } as const
export const MOMENT_KINDS = { pouso: 'Pouso', loot: 'Loot', rotacao: 'Rotação', posicao: 'Posição', briga: 'Briga', queda: 'Queda', fim: 'Fim de partida' } as const
export const VERDICTS = { boa: 'Boa decisão', ruim: 'Erro', duvida: 'Em dúvida' } as const
export type MatchKind = keyof typeof MATCH_KINDS
export type MomentKind = keyof typeof MOMENT_KINDS
export type Verdict = keyof typeof VERDICTS
/** `t`: segundos desde o começo da partida. x e y vão de 0 a 1, ou null quando não foi marcado no mapa. */
export interface Moment { id: string; t: number; kind: MomentKind; verdict: Verdict; text: string; x: number | null; y: number | null }
export interface MatchLog { id: string; at: string; date: string; title: string; map: string; mode: 'ranqueada' | 'normal'; kind: MatchKind; team: string; place: number | null; kills: number | null; lesson: string; moments: Moment[] }
export const MAX_MOMENTS = 60, MAX_TIME = 2400

const text = (x: unknown, n: number) => typeof x === 'string' ? x.slice(0, n) : ''
const id = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{4,60}$/.test(x)
const int = (x: unknown, a: number, b: number): x is number => Number.isInteger(x) && (x as number) >= a && (x as number) <= b
const unit = (x: unknown): x is number => typeof x === 'number' && x >= 0 && x <= 1
/** Devolve null quando o registro não serve. Um momento estragado é ignorado sem perder a partida. */
export function cleanMatch(m: any): MatchLog | null {
  if (!id(m?.id) || typeof m.map !== 'string' || !/^[a-z-]{2,30}$/.test(m.map) || !Object.hasOwn(MATCH_KINDS, m.kind) || !Array.isArray(m.moments)) return null
  if (typeof m.at !== 'string' || isNaN(Date.parse(m.at)) || typeof m.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(m.date) || isNaN(Date.parse(m.date))) return null
  const seen = new Set<string>(), moments: Moment[] = []
  for (const k of m.moments) {
    if (moments.length === MAX_MOMENTS) break
    if (!id(k?.id) || seen.has(k.id) || !int(k.t, 0, MAX_TIME) || !Object.hasOwn(MOMENT_KINDS, k.kind) || !Object.hasOwn(VERDICTS, k.verdict)) continue
    seen.add(k.id); const on = unit(k.x) && unit(k.y)
    moments.push({ id: k.id, t: k.t, kind: k.kind, verdict: k.verdict, text: text(k.text, 500), x: on ? k.x : null, y: on ? k.y : null })
  }
  return { id: m.id, at: m.at, date: m.date, title: text(m.title, 80), map: m.map, mode: m.mode === 'normal' ? 'normal' : 'ranqueada', kind: m.kind, team: text(m.team, 60), place: int(m.place, 1, 100) ? m.place : null, kills: int(m.kills, 0, 100) ? m.kills : null, lesson: text(m.lesson, 1000), moments: moments.sort((a, b) => a.t - b.t) }
}
/** Aceita 12:30, 12 ou 1230. Devolve null quando não dá para entender. */
export function parseTime(s: string): number | null {
  const m = /^\s*(\d{1,2})(?::?([0-5]\d))?\s*$/.exec(s); if (!m) return null
  const t = +m[1] * 60 + +(m[2] ?? 0); return t <= MAX_TIME ? t : null
}
/** Fase da zona em um horário da partida; 0 é antes do primeiro círculo começar a contar. */
export const phaseAt = (z: ZoneMode, t: number) => legAt(zoneLegs(z), t)

export interface Tally { key: string; boa: number; ruim: number; duvida: number }
export function summary(matches: MatchLog[], zones: Record<string, ZoneMode>, timed: (map: string) => boolean) {
  const scored = matches.filter((m): m is MatchLog & { place: number; kills: number } => m.place !== null && m.place <= LOBBY && m.kills !== null)
  const avg = (f: (m: typeof scored[number]) => number) => scored.length ? scored.reduce((s, m) => s + f(m), 0) / scored.length : 0
  const tally = (pairs: [string, Verdict][]) => { const o = new Map<string, Tally>(); for (const [k, v] of pairs) { const x = o.get(k) ?? { key: k, boa: 0, ruim: 0, duvida: 0 }; x[v]++; o.set(k, x) } return [...o.values()] }
  const all = matches.flatMap(m => m.moments.map(k => ({ m, k })))
  return {
    scored: scored.length, place: avg(m => m.place), points: avg(gamePoints), kills: avg(m => m.kills), top8: avg(m => +(m.place <= 8)), zero: scored.filter(m => gamePoints(m) === 0).length,
    byKind: tally(all.map(({ k }) => [k.kind, k.verdict])).sort((a, b) => b.ruim - a.ruim),
    byPhase: tally(all.filter(({ m }) => timed(m.map) && zones[m.mode]).map(({ m, k }) => [String(phaseAt(zones[m.mode], k.t).phase), k.verdict])).sort((a, b) => +a.key - +b.key),
  }
}
