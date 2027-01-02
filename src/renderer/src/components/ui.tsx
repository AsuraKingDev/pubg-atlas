import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Backpack, Bomb, BookOpen, Compass, Wrench, Calculator, Crosshair, Dumbbell, LayoutDashboard, Map as MapIcon, MessageCircleQuestion, Package, Radar, Route, Settings, Star, Swords, Trophy, Car, Check, X, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { Block, Entry, Evidence } from '../../../shared/types'
import type { Area } from '../../../shared/areas'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { fmtDay, STATUS } from '../lib/format'

export const ICONS: Record<string, LucideIcon> = {
  painel: LayoutDashboard, enciclopedia: BookOpen, mapas: MapIcon, drops: Package, mochila: Backpack, fundamentos: Compass, acessorios: Wrench, granadas: Bomb, estrategias: Route, armas: Crosshair, veiculos: Car, combate: Swords,
  academia: Dumbbell, competitivo: Trophy, ferramentas: Calculator, assistente: MessageCircleQuestion, favoritos: Star, atualizacoes: Radar, configuracoes: Settings,
}
export function PageHead({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) {
  return <header className="cabeca"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{aside}</header>
}
export function Status({ e }: { e: Pick<Entry, 'evidence' | 'review'> }) {
  return <span className={'status s-' + e.evidence.status}>{STATUS[e.evidence.status]}</span>
}
export function ReviewMark({ e }: { e: Entry }) {
  return e.review.length ? <span className="revisar" title={e.review.join(' ')}><TriangleAlert size={14} aria-hidden /><span className="oculto">Pede revisão: {e.review.join(' ')}</span></span> : null
}
export function EvidencePanel({ e }: { e: Entry }) {
  const { sources } = useStore()
  const v: Evidence = e.evidence
  return (
    <section className="prova" aria-labelledby="prova-t">
      <h2 id="prova-t">De onde vem</h2>
      <Status e={e} />
      <ul className="fontes">{v.sources.map(s => { const f = sources.get(s.id); return f && <li key={s.id}><button className="link" onClick={() => window.atlas.openSource(f.url)}>{f.title}</button><small>{f.publisher}</small></li> })}</ul>
      <dl>
        <dt>Consultado em</dt><dd>{fmtDay(v.consultedAt)}</dd>
        <dt>Ficha na fonte</dt><dd>{v.sourceUpdatedAt ? fmtDay(v.sourceUpdatedAt) : 'Sem data informada'}</dd>
        {v.reviewed && <><dt>Conferida pelo Atlas</dt><dd>{fmtDay(v.reviewed.at)}, na {v.reviewed.version}</dd></>}
        <dt>Versão do jogo</dt><dd>{v.gameVersion ?? 'A fonte não informa'}</dd>
        <dt>Plataforma</dt><dd>{v.platform}</dd>
        <dt>Modo</dt><dd>{v.mode}</dd>
      </dl>
      {v.reviewed && <p className="obs">{v.reviewed.text}</p>}
      {v.notes && <p className="obs">{v.notes}</p>}
    </section>
  )
}
export function FavButton({ id, label }: { id: string; label?: boolean }) {
  const { user, act } = useStore()
  const on = user.favorites.some(f => f.entryId === id)
  return <button className={'fav' + (on ? ' on' : '') + (label ? ' btn' : '')} aria-pressed={on} title={on ? 'Remover dos favoritos' : 'Salvar nos favoritos'} onClick={e => { e.stopPropagation(); act(window.atlas.setFavorite(id, !on)) }}>
    <Star size={17} fill={on ? 'currentColor' : 'none'} aria-hidden /><span className={label ? '' : 'oculto'}>{on ? 'Salvo' : 'Salvar'}</span></button>
}
export function Note({ id }: { id: string }) {
  const { user, act } = useStore()
  const saved = user.notes.find(n => n.entryId === id)?.text ?? ''
  const [text, setText] = useState(saved)
  const pending = useRef<string | null>(null)
  const flush = useRef(() => {})
  flush.current = () => { if (pending.current === null) return; const t = pending.current; pending.current = null; act(window.atlas.setNote(id, t)) }
  useEffect(() => { if (pending.current === null) return; const t = setTimeout(() => flush.current(), 500); return () => clearTimeout(t) }, [text])
  useEffect(() => { const f = () => flush.current(); addEventListener('beforeunload', f); return () => { removeEventListener('beforeunload', f); f() } }, [])
  return <section className="nota"><label htmlFor="nota">Sua anotação</label>
    <textarea id="nota" value={text} maxLength={20000} rows={4} placeholder="O que você aprendeu ou quer testar" onChange={e => { pending.current = e.target.value; setText(e.target.value) }} onBlur={() => flush.current()} />
    <small>{text !== saved ? 'Salvando…' : saved ? 'Salvo automaticamente' : 'Salva sozinha enquanto você escreve'}</small></section>
}
/** Ordem fixa por pergunta, para a resposta certa não cair sempre no mesmo lugar. */
const mix = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
function Quiz({ b }: { b: Extract<Block, { t: 'quiz' }> }) {
  const [pick, setPick] = useState<number | null>(null)
  return <fieldset className="quiz"><legend>{b.q}</legend>
    {b.options.map((o, i) => [o, i] as const).sort((x, y) => mix(b.q + x[0]) - mix(b.q + y[0])).map(([o, i]) => <button key={o} disabled={pick !== null} className={pick === null ? '' : i === b.answer ? 'certa' : i === pick ? 'errada' : ''} onClick={() => setPick(i)}>
      {pick !== null && i === b.answer && <Check size={16} aria-label="Correta" />}{pick === i && i !== b.answer && <X size={16} aria-label="Incorreta" />}{o}</button>)}
    {pick !== null && <p role="status">{b.why} {pick !== b.answer && <button className="link" onClick={() => setPick(null)}>Tentar de novo</button>}</p>}
  </fieldset>
}
export function Blocks({ body }: { body: Block[] }) {
  return <div className="texto">{body.map((b, i) => {
    if (b.t === 'p') return <p key={i}>{b.text}</p>
    if (b.t === 'note') return <aside key={i} className="destaque"><h3>{b.title}</h3><p>{b.text}</p></aside>
    if (b.t === 'quiz') return <Quiz key={i} b={b} />
    const tag = b.status && <span className={'status s-' + b.status}>{STATUS[b.status]}</span>
    if (b.t === 'table') return <section key={i} className="ficha"><h2>{b.title}{tag}</h2><table><thead><tr>{b.cols.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{b.rows.map(r => <tr key={r[0]}>{r.map((x, n) => n ? <td key={n}>{x}</td> : <th key={n} scope="row">{x}</th>)}</tr>)}</tbody></table>{b.note && <p className="legenda">{b.note}</p>}{b.why && <p className="porque"><b>Por quê:</b> {b.why}</p>}</section>
    const L = b.t === 'list' ? 'ul' : 'ol'
    return <section key={i} className={b.t}><h2>{b.title}{tag}</h2><L>{b.items.map(x => <li key={x}>{x}</li>)}</L>{b.why && <p className="porque"><b>Por quê:</b> {b.why}</p>}</section>
  })}</div>
}
export function Pending({ area, title = 'Ainda não está aqui' }: { area: Area; title?: string }) {
  if (!area.pending.length) return null
  return <section className="faltam"><h2>{title}</h2><ul>{area.pending.map(p => <li key={p.title}><span>{p.title}</span><small>{p.needs ? `Aguardando fonte: ${p.needs}` : 'Em desenvolvimento'}</small></li>)}</ul></section>
}
/** Atalhos para outras páginas da base. Ignora o que um pacote tiver removido. */
export function Related({ ids, title = 'Veja também' }: { ids?: string[]; title?: string }) {
  const { byId } = useStore()
  const items = (ids ?? []).map(i => byId.get(i)).filter((e): e is Entry => !!e)
  if (!items.length) return null
  return <section><h2>{title}</h2><p className="onde">{items.map(e => <button key={e.id} className="chip" onClick={() => go(entryPath(e))}>{e.title}</button>)}</p></section>
}
export function EntryRows({ items, meta }: { items: Entry[]; meta?: (e: Entry) => ReactNode }) {
  return <ul className="linhas">{items.map(e => { const I = ICONS[e.area]; return <li key={e.id}><button onClick={() => go(entryPath(e))}><I size={17} aria-hidden /><span><b>{e.title}</b><small>{meta ? meta(e) : e.subtitle}</small></span></button></li> })}</ul>
}
