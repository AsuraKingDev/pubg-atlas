import { routeEnds, type Pt } from './drop'

/** Uma partida importada da API oficial. Pontos vão de 0 a 1 no mapa. Nenhum nome de jogador é guardado. */
export interface Flown {
  id: string; map: string; at: string
  /** official, competitive ou airoyale (casual). */
  type: string; mode: string
  /** minha: o jogador estava nela. amostra: partida de outras pessoas, sorteada pela KRAFTON. */
  origin: 'minha' | 'amostra'
  /** Onde a rota do avião entra e sai do mapa. null: a partida não trouxe pontos suficientes. */
  a: Pt | null; b: Pt | null
  /** Onde cada pessoa pousou no primeiro salto. `1` no fim: era do seu time. */
  landings: [number, number, 0 | 1][]
  me: Mine | null
}
export interface Mine {
  place: number | null; kills: number; damage: number; survived: number
  land: [number, number] | null
  /** Segundo da partida, x e y. */
  path: [number, number, number][]; kills_at: [number, number, number][]; death: [number, number, number] | null
  /** Círculos brancos: segundo, x, y e raio, como fração do mapa. */
  circles: [number, number, number, number][]
}
/** O que a tela recebe: sem os caminhos, para a lista abrir depressa com centenas de partidas. */
export interface FlownRow { id: string; map: string; at: string; type: string; mode: string; origin: Flown['origin']; a: Pt | null; b: Pt | null; people: number; me: { place: number | null; kills: number; land: [number, number] | null; near: number } | null }
/** Quem pousou a até esta distância conta como "caiu perto de você". */
export const NEAR_M = 200
export const TYPES: Record<string, string> = { official: 'Normal', competitive: 'Ranqueada', airoyale: 'Casual' }

export interface ImportState { phase: 'parado' | 'importando' | 'pronto' | 'erro'; done: number; total: number; added: number; skipped: number; bytes: number; message: string; key: boolean }
export const SAMPLE_SIZES = [25, 50, 100]
export const PLAYER = /^[\w-]{3,24}$/

const r4 = (n: number) => Math.round(n * 1e4) / 1e4
const sec = (n: number) => Math.max(0, Math.round(n))

/** Reta que passa pelos pontos do avião, no sentido do tempo. null quando não dá para confiar. */
export function fitFlight(points: (Pt & { t: number })[]): [Pt, Pt] | null {
  let p = points
  for (let round = 0; ; round++) {
    if (p.length < 4) return null
    const n = p.length, mean = (f: (q: Pt & { t: number }) => number) => p.reduce((s, q) => s + f(q), 0) / n
    const x = mean(q => q.x), y = mean(q => q.y), t = mean(q => q.t)
    let xx = 0, yy = 0, xy = 0, tx = 0, ty = 0
    for (const q of p) { const X = q.x - x, Y = q.y - y, T = q.t - t; xx += X * X; yy += Y * Y; xy += X * Y; tx += T * X; ty += T * Y }
    const ang = Math.atan2(2 * xy, xx - yy) / 2; let ux = Math.cos(ang), uy = Math.sin(ang)
    if (ux * tx + uy * ty < 0) { ux = -ux; uy = -uy }
    const off = p.map(q => Math.abs((q.x - x) * uy - (q.y - y) * ux)), along = p.map(q => (q.x - x) * ux + (q.y - y) * uy)
    const bad = Math.max(...off)
    if (bad > .01) {
      // Um ponto fora da reta é tirado; se a maioria não forma uma reta, não há rota.
      const mid = [...off].sort((i, j) => i - j)[Math.floor(n / 2)], keep = p.filter((_, i) => off[i] <= Math.max(.004, mid * 2.5))
      if (round === 8 || keep.length === n || keep.length < points.length * .6) return null
      p = keep; continue
    }
    if (Math.max(...along) - Math.min(...along) < .15 || Math.abs(ux * tx + uy * ty) < 1e-9) return null
    const [a, b] = routeEnds({ x, y }, { x: x + ux, y: y + uy }), ok = (q: Pt) => q.x >= -.001 && q.x <= 1.001 && q.y >= -.001 && q.y <= 1.001
    const c = (q: Pt) => ({ x: r4(Math.min(1, Math.max(0, q.x))), y: r4(Math.min(1, Math.max(0, q.y))) })
    return ok(a) && ok(b) && Math.hypot(a.x - b.x, a.y - b.y) > .1 ? [c(a), c(b)] : null
  }
}

/** Lê os registros de uma partida. `account` é a conta do jogador, ou null em partida de amostra. */
export function readTelemetry(events: unknown, extentCm: number, account: string | null) {
  if (!Array.isArray(events)) throw new Error('Registro da partida em formato desconhecido')
  const of = (l: any): Pt | null => Number.isFinite(l?.x) && Number.isFinite(l?.y) ? { x: l.x / extentCm, y: l.y / extentCm } : null
  const inside = (p: Pt | null): p is Pt => !!p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
  const start = Date.parse(events.find(e => e?._T === 'LogMatchStart')?._D ?? events[0]?._D), when = (e: any) => (Date.parse(e._D) - start) / 1000
  const plane: (Pt & { t: number })[] = [], land = new Map<string, [number, number, number]>(), circles: Mine['circles'] = [], path: Mine['path'] = [], kills: Mine['path'] = []
  let death: Mine['death'] = null, team: number | null = null
  for (const e of events) {
    const c = e?.character, t = e && when(e)
    if (!e || !Number.isFinite(t)) continue
    const p = of(c?.location), early = !(e.common?.isGame >= 1)
    if ((e._T === 'LogPlayerPosition' || e._T === 'LogVehicleLeave') && early && p && e.vehicle?.vehicleType === 'TransportAircraft') plane.push({ ...p, t })
    if (e._T === 'LogParachuteLanding' && inside(p) && typeof c.accountId === 'string' && !c.accountId.startsWith('ai.') && !land.has(c.accountId)) land.set(c.accountId, [p.x, p.y, c.teamId])
    if (!account) continue
    if (c?.accountId === account && team === null && Number.isInteger(c.teamId)) team = c.teamId
    if (e._T === 'LogPlayerPosition' && c?.accountId === account && inside(p) && e.common?.isGame > 0) path.push([sec(t), r4(p.x), r4(p.y)])
    if (e._T === 'LogPlayerKillV2') {
      const v = of(e.victim?.location)
      if (e.killer?.accountId === account && e.victim?.accountId !== account && inside(v)) kills.push([sec(t), r4(v.x), r4(v.y)])
      if (e.victim?.accountId === account && inside(v)) death = [sec(t), r4(v.x), r4(v.y)]
    }
    if (e._T === 'LogGameStatePeriodic') {
      const g = e.gameState, w = of(g?.poisonGasWarningPosition), r = g?.poisonGasWarningRadius / extentCm, last = circles.at(-1)
      if (w && r > 0 && r < 2 && (!last || Math.abs(last[3] - r) > 1e-4) && circles.length < 20) circles.push([sec(t), r4(w.x), r4(w.y), r4(r)])
    }
  }
  const line = fitFlight(plane), mine = account ? land.get(account) : undefined
  return {
    a: line?.[0] ?? null, b: line?.[1] ?? null,
    // O próprio pouso fica só em `me`, para não contar como outra pessoa.
    landings: [...land].filter(([id]) => id !== account).map(([, [x, y, tm]]): Flown['landings'][number] => [r4(x), r4(y), team !== null && tm === team ? 1 : 0]),
    me: account ? { land: mine ? [r4(mine[0]), r4(mine[1])] as [number, number] : null, path: path.slice(0, 600), kills_at: kills.slice(0, 100), death, circles } : null,
  }
}

const unit = (x: unknown): x is number => typeof x === 'number' && x >= 0 && x <= 1
const num = (x: unknown, max: number): x is number => typeof x === 'number' && x >= 0 && x <= max
/** Devolve null quando o registro não serve. Usado ao gravar e ao importar um arquivo. */
export function cleanFlown(m: any): Flown | null {
  if (typeof m?.id !== 'string' || !/^[\w-]{8,60}$/.test(m.id) || typeof m.map !== 'string' || !/^[a-z-]{2,30}$/.test(m.map) || typeof m.at !== 'string' || isNaN(Date.parse(m.at)) || !Object.hasOwn(TYPES, m.type)) return null
  if (!['minha', 'amostra'].includes(m.origin) || (m.origin === 'minha') !== !!m.me) return null
  const pt = (p: any): Pt | null => unit(p?.x) && unit(p?.y) ? { x: p.x, y: p.y } : null, a = pt(m.a), b = pt(m.b), list = (x: unknown): any[] => Array.isArray(x) ? x : []
  const spot = (q: any): q is [number, number, number] => num(q?.[0], 7200) && unit(q[1]) && unit(q[2]), three = (q: any): [number, number, number] => [q[0], q[1], q[2]], u = m.me
  return { id: m.id, map: m.map, at: m.at, type: m.type, mode: typeof m.mode === 'string' ? m.mode.slice(0, 30) : '', origin: m.origin, a: a && b && a, b: a && b && b,
    landings: list(m.landings).filter(q => unit(q?.[0]) && unit(q[1])).slice(0, 110).map(q => [q[0], q[1], q[2] === 1 ? 1 : 0]),
    me: u && { place: num(u.place, 100) && u.place > 0 ? u.place : null, kills: num(u.kills, 100) ? u.kills : 0, damage: num(u.damage, 20000) ? u.damage : 0, survived: num(u.survived, 7200) ? u.survived : 0,
      land: unit(u.land?.[0]) && unit(u.land[1]) ? [u.land[0], u.land[1]] : null, path: list(u.path).filter(spot).slice(0, 600).map(three), kills_at: list(u.kills_at).filter(spot).slice(0, 100).map(three), death: spot(u.death) ? three(u.death) : null,
      circles: list(u.circles).filter(q => num(q?.[0], 7200) && [q[1], q[2], q[3]].every(n => typeof n === 'number' && Math.abs(n) <= 2)).slice(0, 20).map(q => [q[0], q[1], q[2], q[3]]) } }
}
export function toRow(f: Flown, extentCm: number): FlownRow {
  const l = f.me?.land, m = extentCm / 100
  return { id: f.id, map: f.map, at: f.at, type: f.type, mode: f.mode, origin: f.origin, a: f.a, b: f.b, people: f.landings.length + (l ? 1 : 0),
    me: f.me && { place: f.me.place, kills: f.me.kills, land: l ?? null, near: l ? f.landings.filter(q => !q[2] && Math.hypot(q[0] - l[0], q[1] - l[1]) * m <= NEAR_M).length : 0 } }
}

/** Duas rotas são a mesma quando, sobre o mapa, nunca se afastam mais que isto (fração do lado: 800 m em 8 km). */
export const SAME = .1
export interface FlightGroup {
  id: string
  /** Rota que aconteceu de verdade, a que tem mais parecidas. Vai no sentido mais comum do grupo. */
  a: Pt; b: Pt
  /** Partidas no sentido de `a` para `b` e no sentido contrário. */
  n: number; back: number
  from: string; to: string
}
const off = (p: Pt, a: Pt, b: Pt) => { const dx = b.x - a.x, dy = b.y - a.y; return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.hypot(dx, dy) }
/** Maior afastamento entre duas rotas dentro do mapa, sem olhar o sentido. */
export const gap = (p: { a: Pt; b: Pt }, q: { a: Pt; b: Pt }) => Math.max(off(p.a, q.a, q.b), off(p.b, q.a, q.b), off(q.a, p.a, p.b), off(q.b, p.a, p.b))
const WINDS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste']
export const heading = (a: Pt, b: Pt) => Math.round(Math.atan2(b.x - a.x, a.y - b.y) / (Math.PI / 4) + 8) % 8

/** Junta rotas parecidas em uma só, da mais repetida à menos. Cada partida entra em um grupo só. */
export function groupFlights(rows: { id: string; a: Pt | null; b: Pt | null }[]): FlightGroup[] {
  const all = rows.filter((r): r is { id: string; a: Pt; b: Pt } => !!r.a && !!r.b).sort((x, y) => x.id.localeCompare(y.id)), out: FlightGroup[] = []
  const near = all.map(() => [] as { j: number; d: number }[])
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const d = gap(all[i], all[j]); if (d <= SAME) { near[i].push({ j, d }); near[j].push({ j: i, d }) } }
  const left = new Set(all.keys())
  while (left.size) {
    let best = -1, size = -1, sum = 0
    for (const i of left) { let n = 0, s = 0; for (const x of near[i]) if (left.has(x.j)) { n++; s += x.d } if (n > size || n === size && s < sum) { best = i; size = n; sum = s } }
    const c = all[best], mates = near[best].filter(x => left.has(x.j)), ux = c.b.x - c.a.x, uy = c.b.y - c.a.y
    const same = 1 + mates.filter(({ j }) => (all[j].b.x - all[j].a.x) * ux + (all[j].b.y - all[j].a.y) * uy > 0).length, other = 1 + mates.length - same
    const [a, b] = other > same ? [c.b, c.a] : [c.a, c.b], h = heading(a, b)
    out.push({ id: c.id, a, b, n: Math.max(same, other), back: Math.min(same, other), from: WINDS[(h + 4) % 8], to: WINDS[h] })
    left.delete(best); for (const x of mates) left.delete(x.j)
  }
  return out.sort((x, y) => y.n + y.back - x.n - x.back || x.id.localeCompare(y.id))
}
/** Só o que já se repetiu, e quantas partidas ficaram de fora por terem rota única. */
export function repeated(rows: { id: string; a: Pt | null; b: Pt | null }[]) {
  const g = groupFlights(rows), again = g.filter(x => x.n + x.back > 1)
  return { groups: again, total: g.reduce((s, x) => s + x.n + x.back, 0), single: g.length - again.length }
}
