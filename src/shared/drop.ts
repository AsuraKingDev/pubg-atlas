export interface Pt { x: number; y: number }
/** Faixa de saída medida pelo criador do vídeo citado na aula "Cair mais rápido". */
export const EXIT_MIN = 700, EXIT_MAX = 750, EXIT = 725

export interface Jump {
  /** ideal: dá para sair na faixa; longe: a rota não chega perto; borda: a faixa cai antes de o avião entrar no mapa. */
  kind: 'ideal' | 'longe' | 'borda'
  exit: Pt
  /** Distância horizontal, em metros, entre a saída e o destino. */
  distance: number
  /** Menor distância, em metros, entre a rota e o destino. */
  closest: number
}
/** Onde sair do avião. Pontos vão de 0 a 1 no mapa; o avião voa em linha reta de `a` para `b`. */
export function planJump(target: Pt, a: Pt, b: Pt, extentCm: number): Jump | null {
  const m = extentCm / 100, dx = (b.x - a.x) * m, dy = (b.y - a.y) * m, len = Math.hypot(dx, dy)
  if (len < 1) return null
  const ux = dx / len, uy = dy / len, at = (t: number): Pt => ({ x: a.x + ux * t / m, y: a.y + uy * t / m })
  const near = (target.x - a.x) * m * ux + (target.y - a.y) * m * uy
  const c = at(near), closest = Math.hypot(c.x - target.x, c.y - target.y) * m
  const [enter, leave] = clip(a, ux / m, uy / m)
  const far = closest > EXIT
  const want = far ? near : near - Math.sqrt(EXIT ** 2 - closest ** 2), t = Math.min(Math.max(want, enter), leave)
  const exit = at(t), distance = Math.hypot(exit.x - target.x, exit.y - target.y) * m
  return { kind: far ? 'longe' : t !== want ? 'borda' : 'ideal', exit, distance, closest }
}
/** Trecho da rota que passa sobre o mapa, em metros a partir de `a`. */
function clip(a: Pt, vx: number, vy: number): [number, number] {
  let lo = -Infinity, hi = Infinity
  for (const [p, v] of [[a.x, vx], [a.y, vy]]) if (v) { const s = (0 - p) / v, e = (1 - p) / v; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)) }
  return [lo, hi]
}
export function routeEnds(a: Pt, b: Pt): [Pt, Pt] {
  const vx = b.x - a.x, vy = b.y - a.y, [s, e] = clip(a, vx, vy)
  return [{ x: a.x + vx * s, y: a.y + vy * s }, { x: a.x + vx * e, y: a.y + vy * e }]
}

const WINDS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste']
const ARROWS = '↑↗→↘↓↙←↖'
const toward = (i: number): Pt => { const r = i % 8 * Math.PI / 4; return { x: Math.sin(r), y: -Math.cos(r) } }
/** Quanto a rota lateral se afasta do centro, em fração do lado do mapa. */
const ASIDE = .25
export type Side = 'centro' | 'direita' | 'esquerda'
export interface Flight { id: string; dir: number; side: Side; a: Pt; b: Pt; /** "do oeste para o leste" */ way: string; arrow: string; /** "pelo centro", "pelo lado sul" */ by: string }
/** Rotas de exemplo do Atlas: 8 direções, cada uma pelo centro ou por um dos lados. Não são rotas publicadas. */
export const FLIGHTS: Flight[] = WINDS.flatMap((w, dir) => (['centro', 'direita', 'esquerda'] as Side[]).map(side => {
  const u = toward(dir), turn = side === 'direita' ? 2 : 6, p = toward(dir + turn), off = side === 'centro' ? 0 : ASIDE, c = { x: .5 + p.x * off, y: .5 + p.y * off }
  const [a, b] = routeEnds(c, { x: c.x + u.x * .1, y: c.y + u.y * .1 })
  return { id: `${dir}-${side}`, dir, side, a, b, way: `do ${WINDS[(dir + 4) % 8]} para o ${w}`, arrow: ARROWS[dir], by: side === 'centro' ? 'pelo centro' : `pelo lado ${WINDS[(dir + turn) % 8]}` }
}))
/** Metros que o avião voa sobre o mapa até o ponto de saída. */
export const flown = (f: { a: Pt }, j: Jump, extentCm: number) => Math.hypot(j.exit.x - f.a.x, j.exit.y - f.a.y) * extentCm / 100
/** Da rota que deixa você no destino mais cedo à pior: primeiro as que permitem o salto rápido, pela que chega antes ao ponto de saída. */
export function bestFlights(target: Pt, extentCm: number) {
  return FLIGHTS.map(f => { const jump = planJump(target, f.a, f.b, extentCm)!; return { f, jump, flown: flown(f, jump, extentCm) } })
    .sort((x, y) => +(x.jump.kind === 'longe') - +(y.jump.kind === 'longe') || (x.jump.kind === 'longe' ? x.jump.closest - y.jump.closest : x.flown - y.flown) || x.f.id.localeCompare(y.f.id))
}
/** Lugares que o salto rápido alcança nesta rota, na ordem em que o avião passa. */
export const reachable = <T extends Pt>(places: T[], a: Pt, b: Pt, extentCm: number) => places.flatMap(place => { const jump = planJump(place, a, b, extentCm); return jump && jump.kind !== 'longe' ? [{ place, jump, flown: flown({ a: routeEnds(a, b)[0] }, jump, extentCm) }] : [] }).sort((x, y) => x.flown - y.flown)
