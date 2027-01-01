import { useMemo, useState } from 'react'
import type { Entry, GuideData, ZoneMode } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { clock, legAt, zoneLegs } from '../../../shared/zone'
import { FavButton, PageHead, Pending, Status } from '../components/ui'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { Filter } from './Tables'

const GROUPS: Record<string, [string, string][]> = {
  fundamentos: [['sobreviver', 'Sobreviver'], ['combate', 'Vencer a troca'], ['base', 'Usar o jogo']],
  estrategias: [['rotacao', 'Chegar'], ['posicao', 'Segurar'], ['equipe', 'Jogar junto']],
  combate: [['distancia', 'Escolher a distância'], ['terreno', 'Usar o lugar'], ['desvantagem', 'Virar a briga']],
}
const Guides = (area: string, missing?: string) => function Guides() {
  const a = areaById(area)!
  const all = useStore().list('guide').filter(e => e.area === area) as Entry<GuideData>[]
  return <><PageHead title={a.name}>{a.purpose}</PageHead>
    <div className="temas">{GROUPS[area].map(([k, n]) => <section key={k}><h2>{n}</h2><ul>{all.filter(e => e.data.group === k).map(e =>
      <li key={e.id}><button onClick={() => go(entryPath(e))}><b>{e.title}</b><span>{e.summary}</span></button><Status e={e} /><FavButton id={e.id} /></li>)}</ul></section>)}</div>
    <Pending area={a} title={missing} /></>
}
export const Basics = Guides('fundamentos', 'Falta uma fonte confiável'), Strategies = Guides('estrategias'), Combat = Guides('combate')

/** Linha do tempo da zona: a faixa cheia é zona parada, a listrada é zona andando. */
export function ZoneView({ modes }: { modes: Record<string, ZoneMode> }) {
  const [mode, setMode] = useState(Object.keys(modes)[0]), [t, setT] = useState(690)
  const legs = useMemo(() => zoneLegs(modes[mode]), [modes, mode])
  const end = legs[legs.length - 1].to, now = legAt(legs, t), left = clock(now.to - t)
  return <section className="zona"><h2>Linha do tempo</h2>
    <Filter value={mode} set={m => { setMode(m); const L = zoneLegs(modes[m]); setT(x => Math.min(x, L[L.length - 1].to)) }} options={Object.entries(modes).map(([k, m]) => [k, m.name])} />
    <p className="zona-agora" role="status"><b>{clock(t)}</b><span>{t >= end ? 'A última zona terminou de fechar.' : now.kind === 'inicio' ? `Sem círculo ainda. O primeiro aparece em ${left}.` : now.kind === 'espera' ? `Fase ${now.phase}, zona parada. Começa a fechar em ${left}.` : `Fase ${now.phase}, zona fechando. Para em ${left}.`}</span></p>
    <div className="zona-linha"><div className="zona-faixa" aria-hidden>{legs.map(l => <i key={l.phase + l.kind} className={l.kind + (l === now ? ' agora' : '')} style={{ flexGrow: l.to - l.from }}>{l.kind === 'espera' && l.to - l.from >= 30 && l.phase}</i>)}</div>
      <input type="range" min={0} max={end} step={10} value={t} aria-label="Minuto da partida" aria-valuetext={clock(t)} onChange={e => setT(+e.target.value)} /></div>
    <p className="legenda"><i className="amostra espera" /> zona parada <i className="amostra fecha" /> zona fechando. Arraste para ver qualquer minuto da partida.</p>
    <div className="ficha"><table><thead><tr>{['Fase', 'Espera', 'Fecha em', 'Começa a fechar', 'Termina'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{modes[mode].phases.map(([w, s], i) => { const L = legs[i * 2 + 2]; return <tr key={i} className={now.phase === i + 1 ? 'atual' : ''}><th scope="row">{i + 1}</th><td>{w} s</td><td>{s} s</td><td>{clock(L.from)}</td><td>{clock(L.to)}</td></tr> })}</tbody></table></div>
  </section>
}
