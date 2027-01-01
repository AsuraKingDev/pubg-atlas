import { useState } from 'react'
import type { Scheme } from '../../../shared/types'
import { Filter } from '../pages/Tables'

const line = (p: number[][]) => 'M' + p.map(q => q.join(' ')).join('L')
/** Desenhos táticos: um esquema por vez, com o caminho se traçando quando você troca. */
export function SchemeView({ all }: { all: Scheme[] }) {
  const [n, set] = useState(all[0].name), s = all.find(x => x.name === n) ?? all[0]
  return <section className="esquema"><h2>{s.now ? 'Veja no desenho' : 'A ideia no desenho'}</h2>
    {all.length > 1 && <Filter value={s.name} set={set} options={all.map(x => [x.name, x.name])} />}
    <div><svg key={s.name} viewBox="0 0 100 92" role="img" aria-label={`Esquema: ${s.name}. ${s.use}`}>
      {s.now && <><mask id="fora"><rect width="100" height="92" fill="#fff" /><circle cx={s.now[0]} cy={s.now[1]} r={s.now[2]} fill="#000" /></mask><rect className="azul" width="100" height="92" mask="url(#fora)" /><circle className="atual" cx={s.now[0]} cy={s.now[1]} r={s.now[2]} /></>}
      {s.next && <circle className="proximo" cx={s.next[0]} cy={s.next[1]} r={s.next[2]} />}
      {s.walls?.map((w, i) => <rect key={i} className="muro" x={w[0]} y={w[1]} width={w[2]} height={w[3]} rx=".8" />)}
      {s.smoke?.map((q, i) => <circle key={i} className="fumaca" cx={q[0]} cy={q[1]} r={q[2]} />)}
      {s.shots?.map((p, i) => <path key={i} className="tiro" d={line(p)} />)}
      {s.paths.map((p, i) => { const e = p[p.length - 1]; return <g key={i}><path className="rota" pathLength={1} d={line(p)} /><circle className="fim" cx={e[0]} cy={e[1]} r="1.9" /></g> })}
      {s.foes.map((f, i) => <path key={i} className="inimigo" d={`M${f[0] - 1.9} ${f[1] - 1.9}l3.8 3.8m0-3.8l-3.8 3.8`} />)}
      <circle className="voce" cx={s.you[0]} cy={s.you[1]} r="2.4" /></svg>
      <dl><dt>Use quando</dt><dd>{s.use}</dd><dt>Ganha</dt><dd>{s.plus}</dd><dt>Arrisca</dt><dd>{s.minus}</dd></dl></div>
    <p className="legenda chaves"><i className="k-voce" />você <i className="k-inimigo">×</i>inimigo <i className="k-muro" />cobertura{s.next && <><i className="k-proximo" />próximo círculo</>}{s.smoke && <><i className="k-fumaca" />fumaça</>}{s.shots && <><i className="k-tiro" />linha de tiro</>}<span>Esquema, não é um mapa real.</span></p></section>
}
