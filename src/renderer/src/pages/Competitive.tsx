import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { Entry, GuideData, Role, Season } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { compareTeams, gamePoints, LOBBY, PLACE_POINTS, totals, type Criterion, type Game } from '../../../shared/points'
import { FavButton, PageHead, Pending, Status } from '../components/ui'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { DiaryTab } from './Diary'
import { ImportTab } from './Import'
import { Filter } from './Tables'

const GROUPS: [string, string][] = [['equipe', 'Montar a equipe'], ['estrategia', 'Jogar em equipe'], ['campeonatos', 'Disputar campeonatos'], ['analise', 'Aprender com quem vence']]
export function Competitive({ tab = 'estudar', id }: { tab?: string; id?: string }) {
  const { list, byId } = useStore(), a = areaById('competitivo')!, all = (list('guide') as Entry<GuideData>[]).filter(e => e.area === a.id), season = byId.get('guia/temporada-2027')?.data.season as Season | undefined
  return <>{!id && <><PageHead title={a.name}>{a.purpose}</PageHead><Filter value={tab} set={t => go(t === 'estudar' ? 'competitivo' : 'competitivo/' + t)} options={[['estudar', 'Estudar'], ['diario', 'Diário de partidas'], ['importar', 'Importar partidas']]} /></>}
    <div className="aba">{tab === 'diario' ? <DiaryTab id={id} /> : tab === 'importar' ? <ImportTab /> : <>{season && <SeasonView s={season} link />}
      <div className="temas">{GROUPS.map(([k, n]) => <section key={k}><h2>{n}</h2><ul>{all.filter(e => e.data.group === k).map(e =>
        <li key={e.id}><button onClick={() => go(entryPath(e))}><b>{e.title}</b><span>{e.summary}</span></button><Status e={e} /><FavButton id={e.id} /></li>)}</ul></section>)}</div>
      <Pending area={a} /></>}</div></>
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** O ano em uma linha. As pontas são aproximadas porque o anúncio só diz começo, meio ou fim do mês. */
export function SeasonView({ s, link }: { s: Season; link?: boolean }) {
  const a = Date.UTC(s.year, 0, 1), size = Date.UTC(s.year + 1, 0, 1) - a, at = (d: string | number) => (new Date(d).getTime() - a) / size * 100, now = Date.now(), today = at(now)
  const next = s.events.find(e => Date.parse(e.to) > now), live = next && Date.parse(next.from) <= now
  return <section className="temporada"><h2>{link ? <button className="link" onClick={() => go('competitivo/guia/temporada-2027')}>Temporada {s.year}</button> : `Temporada ${s.year}`}</h2>
    <p>{next ? <>{live ? 'Previsto para agora: ' : 'A seguir: '}<b>{next.name}</b>, {next.when}.</> : `A temporada ${s.year} terminou. Falta cadastrar a seguinte.`}</p>
    <div className="ano" role="img" aria-label={s.events.map(e => `${e.name}: ${e.when}`).join('; ')}><div className="meses">{MONTHS.map(m => <span key={m}>{m}</span>)}</div>
      <div className="blocos">{s.events.map(e => <i key={e.name} className={e.kind + (e === next ? ' agora' : '')} title={`${e.name}: ${e.when}`} style={{ left: at(e.from) + '%', width: at(e.to) - at(e.from) + '%' }}><span>{e.name}</span></i>)}{today >= 0 && today <= 100 && <u style={{ left: today + '%' }} title="Hoje" />}</div></div>
    <p className="legenda">{s.note}</p></section>
}

export function RolesView({ roles }: { roles: Role[] }) {
  const [k, set] = useState(roles[0].id), r = roles.find(x => x.id === k) ?? roles[0]
  return <section className="funcoes"><div role="tablist" aria-label="Funções" aria-orientation="vertical">{roles.map(x => <button key={x.id} role="tab" aria-selected={x === r} onClick={() => set(x.id)}><b>{x.name}</b>{x.en !== x.name && <small>{x.en}</small>}</button>)}</div>
    <div role="tabpanel" aria-label={r.name}><h2>{r.name}</h2><ul>{r.does.map(d => <li key={d}>{d}</li>)}</ul>
      <dl><dt>Onde fica</dt><dd>{r.place}</dd><dt>O que fala</dt><dd>{r.says}</dd><dt>Leva</dt><dd>{r.carry}</dd><dt>Erro que custa</dt><dd>{r.wrong}</dd><dt>Combina com</dt><dd>{r.fits}</dd></dl>
      {r.atlas && <p className="legenda">As fontes para PC falam pouco desta função. A descrição é organização do Atlas.</p>}</div></section>
}

const BY: Record<Criterion, string> = { total: 'no total de pontos', colocacao: 'no desempate: tem mais pontos de colocação', ultima: 'no desempate: pontuou mais na última partida', 'ultimo-lugar': 'no desempate: terminou melhor a última partida', dano: '' }
const DEFAULT: [Game, Game][] = [[{ place: 3, kills: 10 }, { place: 1, kills: 5 }]]
function Cell({ g, who, n, set }: { g: Game; who: string; n: number; set: (g: Game) => void }) {
  return <td><div><select aria-label={`Lugar, ${who}, partida ${n}`} value={g.place} onChange={e => set({ ...g, place: +e.target.value })}>{Array.from({ length: LOBBY }, (_, i) => <option key={i} value={i + 1}>{i + 1}º</option>)}</select>
    <input aria-label={`Abates, ${who}, partida ${n}`} inputMode="numeric" value={g.kills} onFocus={e => e.target.select()} onChange={e => set({ ...g, kills: Math.min(60, +e.target.value.replace(/\D/g, '').slice(0, 2)) })} /><b>{gamePoints(g)}</b></div></td>
}
export function ScoringView() {
  const [rows, setRows] = useState(DEFAULT), a = rows.map(r => r[0]), b = rows.map(r => r[1]), A = totals(a), B = totals(b), c = compareTeams(a, b)
  const set = (i: number, k: 0 | 1, g: Game) => setRows(rows.map((r, n) => n === i ? (k ? [r[0], g] : [g, r[1]]) : r))
  return <section className="pontuar"><div className="ficha"><h2>Pontos por colocação</h2><ol className="degraus">{PLACE_POINTS.map((p, i) => <li key={i}><b>{p}</b><small>{i + 1}º</small></li>)}<li><b>0</b><small>9º ao 16º</small></li></ol><p>Cada abate soma mais 1.</p></div>
    <div><h2>Some e compare</h2><table className="somar"><thead><tr><th scope="col">Partida</th><th scope="col">Sua equipe<small>lugar, abates, pontos</small></th><th scope="col">Rival<small>lugar, abates, pontos</small></th><th><span className="oculto">Tirar</span></th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{i + 1}</th><Cell g={r[0]} who="sua equipe" n={i + 1} set={g => set(i, 0, g)} /><Cell g={r[1]} who="rival" n={i + 1} set={g => set(i, 1, g)} /><td>{rows.length > 1 && <button className="tirar" title={`Tirar a partida ${i + 1}`} onClick={() => setRows(rows.filter((_, n) => n !== i))}><X size={16} aria-hidden /></button>}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Total</th>{[A, B].map((t, i) => <td key={i}><b>{t.total}</b><small>{t.place} de colocação, {t.kills} de abates</small></td>)}<td /></tr></tfoot></table>
      <p className="veredito" role="status">{c.lead === 0 ? 'Empate até aqui. O critério final é o dano na última partida.' : <><b>{c.lead > 0 ? 'Sua equipe' : 'O rival'}</b> está na frente {BY[c.by]}.</>}</p>
      <div className="acoes"><button className="btn" disabled={rows.length >= 20} onClick={() => setRows([...rows, [{ place: 8, kills: 0 }, { place: 8, kills: 0 }]])}><Plus size={16} aria-hidden />Partida</button>{rows.length > 1 && <button className="btn" onClick={() => setRows(DEFAULT)}>Recomeçar</button>}</div></div></section>
}
