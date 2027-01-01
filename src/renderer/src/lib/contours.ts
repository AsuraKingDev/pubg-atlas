/** Curvas de nível abstratas para a abertura. Não representam nenhum mapa do jogo. */
const HILLS = [[.22, .3, .16, 1], [.36, .62, .2, .8], [.62, .34, .22, 1.1], [.82, .7, .17, .9], [.5, .9, .14, .5], [.08, .82, .15, .7], [.93, .16, .13, .6]]
const W = 96, H = 54
export function contours(w: number, h: number, levels = [.18, .32, .46, .6, .74, .88, 1.02]) {
  const f = (i: number, j: number) => HILLS.reduce((s, [x, y, r, a]) => s + a * Math.exp(-((i / W - x) ** 2 + ((j / H - y) * .5625) ** 2) / (r * r * .5)), 0)
  const g = Array.from({ length: H + 1 }, (_, j) => Array.from({ length: W + 1 }, (_, i) => f(i, j)))
  return levels.map(l => {
    let d = ''
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const c = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]
      const at = (a: number, b: number) => (l - a) / (b - a)
      const p: number[][] = []
      if ((c[0] < l) !== (c[1] < l)) p.push([i + at(c[0], c[1]), j])
      if ((c[1] < l) !== (c[2] < l)) p.push([i + 1, j + at(c[1], c[2])])
      if ((c[3] < l) !== (c[2] < l)) p.push([i + at(c[3], c[2]), j + 1])
      if ((c[0] < l) !== (c[3] < l)) p.push([i, j + at(c[0], c[3])])
      for (let k = 0; k + 1 < p.length; k += 2) d += `M${p[k].map((v, n) => (v * (n ? h / H : w / W)).toFixed(1)).join(' ')}L${p[k + 1].map((v, n) => (v * (n ? h / H : w / W)).toFixed(1)).join(' ')}`
    }
    return d
  })
}
