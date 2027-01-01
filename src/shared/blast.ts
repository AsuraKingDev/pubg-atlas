/** Dano de uma explosão a `m` metros. A curva é formada por trechos retos; fora dela, zero. */
export function damageAt(curve: [number, number][], m: number) {
  for (let i = 1; i < curve.length; i++) {
    const [x0, y0] = curve[i - 1], [x1, y1] = curve[i]
    if (m >= x0 && m <= x1) return y0 + (y1 - y0) * (m - x0) / (x1 - x0)
  }
  return 0
}
