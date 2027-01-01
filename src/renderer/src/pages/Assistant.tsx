import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CircleHelp, TriangleAlert } from 'lucide-react'
import { EXAMPLES, type Answer, type Detail, type Nature, type Piece } from '../../../shared/assistant'
import { areaById } from '../../../shared/areas'
import { PageHead } from '../components/ui'
import { useAsk, useConversation, type Turn } from '../lib/ask'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { fmtDay } from '../lib/format'

const NATURE: Record<Nature, [string, string]> = {
  fato: ['Fato oficial', 'Publicado pela KRAFTON'], dado: ['Dado da comunidade', 'Medido ou publicado por jogadores'], recomendacao: ['Recomendação', 'Estratégia: depende da situação'],
  conta: ['Conta do Atlas', 'Calculado com os dados da base'], historico: ['Histórico', 'Pode não valer mais'],
}
const Tag = ({ n }: { n: Nature }) => <span className={'marca-n n-' + n} title={NATURE[n][1]}>{NATURE[n][0]}</span>

function Part({ p }: { p: Piece }) {
  const L = p.ordered ? 'ol' : 'ul'
  return <section className="trecho"><Tag n={p.nature} /><div>
    {p.title && <h3>{p.title}</h3>}
    {p.text && <p>{p.text}</p>}
    {p.items && (p.items.length === 1 ? <p>{p.items[0]}</p> : <L>{p.items.map(x => <li key={x}>{x}</li>)}</L>)}
    {p.table && <div className="rola"><table><thead><tr>{p.table.cols.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead><tbody>{p.table.rows.map((r, n) => <tr key={n}>{r.map((x, i) => i ? <td key={i}>{x}</td> : <th key={i} scope="row">{x}</th>)}</tr>)}</tbody></table></div>}
    {p.note && <p className="legenda">{p.note}</p>}
    {p.why && <p className="porque"><b>Por quê:</b> {p.why}</p>}
    {p.example && <p className="porque"><b>Na prática:</b> {p.example}</p>}
  </div></section>
}
function Sources({ a }: { a: Answer }) {
  const { byId, sources } = useStore()
  const used = a.used.map(id => byId.get(id)).filter(e => !!e)
  if (!used.length) return null
  return <section className="origem"><h3>De onde vem</h3><table><thead><tr><th scope="col">Ficha</th><th scope="col">Fonte</th><th scope="col">Versão do jogo</th><th scope="col">Conferida em</th></tr></thead><tbody>
    {used.map(e => <tr key={e.id}><th scope="row"><button className="link" onClick={() => go(entryPath(e))}>{e.title}</button></th>
      <td>{e.evidence.sources.map((s, i) => { const f = sources.get(s.id); return f && <span key={s.id}>{i > 0 && ', '}<button className="link" title={f.title} onClick={() => window.atlas.openSource(f.url)}>{f.publisher}</button></span> })}</td>
      <td>{e.evidence.gameVersion ?? 'Não informada'}</td><td>{fmtDay(e.evidence.consultedAt)}</td></tr>)}</tbody></table></section>
}
function Reply({ t }: { t: Turn }) {
  const { a } = t, ask = useAsk()
  return <div className={'resposta' + (a.found ? '' : ' sem-dado')}>
    <h2>{a.topic}</h2><p className="direta">{a.lead}</p>
    {a.pieces.map((p, i) => <Part key={i} p={p} />)}
    {a.missing.length > 0 && <section className="trecho falta"><span className="marca-n"><CircleHelp size={15} aria-hidden />A base não sabe</span><div>{a.missing.length === 1 ? <p>{a.missing[0]}</p> : <ul>{a.missing.map(m => <li key={m}>{m}</li>)}</ul>}</div></section>}
    {a.warnings.length > 0 && <section className="trecho cuidado"><span className="marca-n"><TriangleAlert size={15} aria-hidden />Pode ter mudado</span><div>{a.warnings.length === 1 ? <p>{a.warnings[0]}</p> : <ul>{a.warnings.map(m => <li key={m}>{m}</li>)}</ul>}</div></section>}
    {a.open.length > 0 && <div className="acoes">{a.open.map(o => <button key={o.path} className="btn" onClick={() => go(o.path)}>{o.label}<ArrowRight size={16} aria-hidden /></button>)}</div>}
    <Sources a={a} />
    {a.follow.length > 0 && <section className="seguir"><h3>Perguntar em seguida</h3><p className="onde">{a.follow.map(f => <button key={f} className="chip" onClick={() => ask(f)}>{f}</button>)}</p></section>}
  </div>
}
export function Assistant() {
  const { user, act, info } = useStore(), { turns, detail, setDetail, clear } = useConversation(), ask = useAsk()
  const [q, setQ] = useState(''), input = useRef<HTMLInputElement>(null), last = turns[0]
  useEffect(() => { input.current?.focus(); document.getElementById('conteudo')?.scrollTo({ top: 0 }) }, [last?.id])
  const recent = user.questions.filter(x => !turns.some(t => t.q === x.q)).slice(0, 8)
  const ideas = <div className="ideias">
    {EXAMPLES.map(g => <section key={g.name}><h2>{g.name}</h2><ul>{g.items.map(x => <li key={x}><button onClick={() => ask(x)}>{x}</button></li>)}</ul></section>)}
    {recent.length > 0 && <section className="recentes"><h2>Perguntas recentes <button className="link" onClick={() => act(window.atlas.clearQuestions())}>Apagar</button></h2><ul>{recent.map(x => <li key={x.q}><button onClick={() => ask(x.q)}>{x.q}</button></li>)}</ul></section>}
  </div>
  return <div className="assistente"><PageHead title="Assistente">{areaById('assistente')!.purpose}</PageHead>
    <form className="perguntar" onSubmit={e => { e.preventDefault(); ask(q); setQ('') }}>
      <input ref={input} value={q} maxLength={300} onChange={e => setQ(e.target.value)} aria-label="Sua pergunta" placeholder={last ? 'Continue: "E em Miramar?", "E a 300 m?"' : 'Qual arma uso para média distância?'} /><button className="btn forte" disabled={!q.trim()}>Perguntar</button>
      <div className="modo" role="group" aria-label="Tipo de resposta">{(['simples', 'tecnica'] as Detail[]).map(d => <button type="button" key={d} aria-pressed={detail === d} onClick={() => setDetail(d)}>{d === 'simples' ? 'Simples' : 'Técnica'}</button>)}</div>
      <p className="legenda">Consulta só a base do Atlas, da atualização {info.latestUpdate}, sem internet. Não é uma IA que escreve sozinha: quando a base não tem a resposta, ele diz.</p>
    </form>
    {last ? <><section aria-live="polite" className="turno"><p className="pergunta">{last.q}</p><Reply key={last.id} t={last} /></section>
      {turns.length > 1 && <section className="anteriores"><h2>Antes nesta conversa <button className="link" onClick={clear}>Limpar conversa</button></h2>{turns.slice(1).map(t => <details key={t.id}><summary>{t.q}</summary><Reply t={t} /></details>)}</section>}
      <details className="mais-ideias"><summary>Exemplos e perguntas recentes</summary>{ideas}</details></> : ideas}
  </div>
}
