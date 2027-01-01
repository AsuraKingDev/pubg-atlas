import { useEffect, useRef, useState } from 'react'

export interface Line { id: string; name: string; color: string; points: [number, number | null][] }
/** Linhas sobre a distância, com leitura ao passar o mouse. Clicar fixa a distância. */
export function LineChart({ lines, max, at, label, fmt, onAt, step }: { lines: Line[]; max: number; at: number; label: string; fmt: (n: number) => string; onAt: (m: number) => void; step?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(800), [over, setOver] = useState<number | null>(null)
  useEffect(() => { const ro = new ResizeObserver(() => setW(box.current!.clientWidth)); ro.observe(box.current!); return () => ro.disconnect() }, [])
  const H = 300, L = 46, R = 118, T = 12, B = 34, top = Math.max(...lines.flatMap(l => l.points.map(p => p[1] ?? 0)), 0) || 1
  const unit = [.1, .2, .5, 1, 2, 5, 10, 20, 25, 50, 100, 200].find(u => top / u <= 5) ?? 500, yMax = Math.ceil(top / unit - 1e-9) * unit
  const X = (m: number) => L + m / max * (w - L - R), Y = (v: number) => H - B - v / yMax * (H - T - B)
  const path = (l: Line) => { let d = '', on = false; for (const [m, v] of l.points) { if (v === null) { on = false; continue } d += on ? (step ? `H${X(m)}V${Y(v)}` : `L${X(m)},${Y(v)}`) : `M${X(m)},${Y(v)}`; on = true } return d }
  const value = (l: Line, m: number) => l.points.reduce((a, b) => Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a)[1]
  // Nomes no fim de cada linha, afastados quando ficariam um sobre o outro.
  const ends = lines.map(l => { const p = [...l.points].reverse().find(p => p[1] !== null); return p ? { l, x: X(p[0]), y: Y(p[1]!) } : null }).filter(e => !!e).sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 17)
  for (let i = ends.length - 1, lim = H - B; i >= 0; i--, lim -= 17) ends[i].y = Math.min(ends[i].y, lim)
  const read = (x: number) => Math.round(Math.min(max, Math.max(0, (x - box.current!.getBoundingClientRect().left - L) / (w - L - R) * max)) / 5) * 5
  const ticks = Array.from({ length: Math.round(yMax / unit) + 1 }, (_, i) => i * unit)
  return <div className="grafico" ref={box} onPointerMove={e => setOver(read(e.clientX))} onPointerLeave={() => setOver(null)} onClick={e => onAt(read(e.clientX))}>
    <svg width={w} height={H} role="img" aria-label={`${label} por distância: ${lines.map(l => l.name).join(', ')}. Os valores na distância escolhida estão na tabela.`}>
      {ticks.map(v => <g key={v}><line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} className="grade" /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
      {[0, 100, 200, 300, 400, 500].filter(m => m <= max).map(m => <text key={m} x={X(m)} y={H - 10} textAnchor="middle">{m} m</text>)}
      <line x1={X(at)} x2={X(at)} y1={T} y2={H - B} className="fixa" />
      {over !== null && <line x1={X(over)} x2={X(over)} y1={T} y2={H - B} className="mira" />}
      {lines.map(l => <path key={l.id} d={path(l)} stroke={l.color} />)}
      {lines.map(l => { const v = value(l, over ?? at); return v !== null && <circle key={l.id} cx={X(over ?? at)} cy={Y(v)} r={4.5} fill={l.color} /> })}
      {ends.map(e => <text key={e.l.id} x={w - R + 10} y={e.y + 4} className="nome">{e.l.name}</text>)}
    </svg>
    {over !== null && <div className="dica" style={{ left: Math.min(X(over) + 12, w - 210) }}><b>{over} m</b>{lines.map(l => { const v = value(l, over); return <span key={l.id}><i style={{ background: l.color }} />{l.name}<em>{v === null ? 'não derruba' : fmt(v)}</em></span> })}</div>}
  </div>
}
