import { useState } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'
import type { Block, Entry, EvidenceStatus, UpdateData } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { compareVersions, type Missing, type Origin } from '../../../shared/updates'
import { PageHead, Pending } from '../components/ui'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { fmtDay, fmtMoment, plural, STATUS } from '../lib/format'

const ORIGIN: Record<Origin, string> = { site: 'Site oficial (pubg.com)', steam: 'Notícias do jogo na Steam' }
const KINDS = ['Armas', 'Itens', 'Veículos', 'Mapas', 'Mecânicas', 'Ranqueada e modos']
const chips = (l: Entry[]) => <p className="onde">{l.map(e => <button key={e.id} className="chip" onClick={() => go(entryPath(e))}>{e.title}</button>)}</p>

function MissingNote({ m, last }: { m: Missing; last: string }) {
  const { byId } = useStore(), hit = (m.mentions ?? []).map(i => byId.get(i)).filter(e => !!e)
  return <li><h3>Atualização {m.version}{compareVersions(m.version, last) < 0 && ' (anterior à última da base)'}</h3><p>{m.at && `Nota de ${fmtDay(m.at)}. `}O Atlas ainda não cadastrou o que ela muda.</p>
    {m.mentions === null ? <p>Não deu para ler o texto da nota, então não sei que fichas ela cita.</p> : hit.length ? <><p>A nota cita {plural(hit.length, 'item da base, que pode', 'itens da base, que podem')} ter mudado:</p>{chips(hit)}</> : <p>O texto não cita nenhuma arma, peça, granada, veículo ou mapa da base.</p>}
    <button className="btn" onClick={() => window.atlas.openNote(m.url)}>Ler a nota oficial<ExternalLink size={16} aria-hidden /></button></li>
}
function Checker() {
  const { user, act, info, checking, runCheck, attempt, pending } = useStore(), c = user.check, failed = attempt && !Object.values(attempt.origins).includes('ok')
  const newer = pending.filter(m => compareVersions(m.version, info.latestUpdate) > 0)
  return <section className="verificar">
    <div className="verificar-topo"><div><h2>{!c ? 'Ainda não verificado' : newer.length ? `Saiu a ${newer[0].version}` : pending.length ? 'Falta uma nota na base' : `Nenhuma nota nova além da ${info.latestUpdate}`}</h2>
      <p>{c ? `Verificado em ${fmtMoment(c.at)}. ${c.latest ? `A última nota oficial encontrada foi a ${c.latest.version}.` : ''}` : 'Clique para comparar a base com a lista oficial de notas.'}</p></div>
      <button className="btn forte" disabled={checking} onClick={() => runCheck()}><RefreshCw size={16} className={checking ? 'gira' : ''} aria-hidden />{checking ? 'Verificando' : 'Verificar agora'}</button></div>
    <div role="status">{failed && <p className="aviso">Nenhuma das duas fontes respondeu agora. {c ? 'O resultado acima é o da verificação anterior.' : 'Veja a sua conexão e tente de novo.'}</p>}</div>
    {attempt && !failed && Object.values(attempt.origins).some(s => s !== 'ok') && <p className="aviso">Só uma das duas fontes respondeu. {Object.entries(attempt.origins).filter(([, s]) => s !== 'ok').map(([o, s]) => `${ORIGIN[o as Origin]}: ${s.toLowerCase()}`).join('. ')}.</p>}
    {pending.length > 0 && <ul className="notas-novas">{pending.map(m => <MissingNote key={m.version} m={m} last={info.latestUpdate} />)}</ul>}
    <label className="chave"><input type="checkbox" checked={user.settings.autoCheck} onChange={e => act(window.atlas.saveSettings({ autoCheck: e.target.checked }))} /><span>Verificar ao abrir o Atlas, no máximo uma vez por dia</span></label>
    <p className="legenda">A verificação lê o site oficial (pubg.com) e as notícias do jogo na Steam, e não envia dados seus. Ela avisa, mas não muda a base: conteúdo novo só entra por uma versão nova do Atlas ou por um pacote. Esta base foi conferida à mão com as notas da {info.latestUpdate}.</p>
  </section>
}
export function Updates() {
  const { list, byId, sources } = useStore(), [kind, setKind] = useState('')
  const ups = list('update') as Entry<UpdateData>[], all = [...byId.values()]
  const stale = all.filter(e => e.review.length), changed = stale.filter(e => e.review.some(r => r.startsWith('A atualização'))), old = stale.filter(e => !changed.includes(e))
  const checked = all.filter(e => e.evidence.reviewed && !e.review.length), gaps = checked.filter(e => e.evidence.reviewed!.open)
  const group = (l: Entry[]) => <ul className="revisoes">{l.map(e => <li key={e.id}><button className="link" onClick={() => go(entryPath(e))}>{e.title}</button><span>{e.evidence.sourceUpdatedAt && `Ficha de ${fmtDay(e.evidence.sourceUpdatedAt)}`}</span></li>)}</ul>
  const part = (u: Entry) => (u.body as Block[]).find((b): b is Extract<Block, { items: string[] }> => 'items' in b && b.title === kind)
  const shown = kind ? ups.filter(u => part(u)) : ups
  const counts = (Object.keys(STATUS) as EvidenceStatus[]).map(s => ({ s, n: all.filter(e => e.evidence.status === s).length })).filter(x => x.n), top = Math.max(...counts.map(x => x.n))
  const uses = new Map<string, number>(); for (const e of all) for (const s of e.evidence.sources) uses.set(s.id, (uses.get(s.id) ?? 0) + 1)
  const oldest = all.map(e => e.evidence.consultedAt).sort()[0]
  return <><PageHead title="Atualizações">{areaById('atualizacoes')!.purpose}</PageHead>
    <Checker />
    <h2 className="sub">O que mudou no jogo</h2>
    <div className="filtro" role="group" aria-label="Assunto">{['', ...KINDS].map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k || 'Tudo'}</button>)}</div>
    <section className="lista-up">{shown.map(u => <article key={u.id}><button onClick={() => go(entryPath(u))}><b>{u.title}</b><small>{fmtDay(u.data.releasedAt)}</small></button>{kind ? <ul>{part(u)!.items.map(x => <li key={x}>{x}</li>)}</ul> : <p>{u.summary}</p>}</article>)}</section>
    <h2 className="sub">Conteúdo que pede revisão</h2><p className="legenda">Uma atualização posterior mexeu no assunto destas fichas. O aviso aparece também dentro de cada uma.</p>{changed.length ? group(changed) : <p className="vazio">Nenhuma.</p>}
    <h2 className="sub">Fichas com mais de dois anos</h2><p className="legenda">Os números podem continuar certos, mas a fonte não os revisa há mais de 24 meses.</p>{old.length ? group(old) : <p className="vazio">Nenhuma.</p>}
    {checked.length > 0 && <><h2 className="sub">Conferidas pelo Atlas</h2><p className="legenda">{plural(checked.length, 'ficha antiga foi conferida', 'fichas antigas foram conferidas')} com notas oficiais e outras fontes. {gaps.length > 0 && `Em ${gaps.length} delas ainda há um ponto em aberto, porque nenhuma fonte que achamos responde:`}</p>
      <ul className="revisoes lacunas">{gaps.map(e => <li key={e.id}><button className="link" onClick={() => go(entryPath(e))}>{e.title}</button><span>{e.evidence.reviewed!.open}</span></li>)}</ul></>}
    <h2 className="sub">De onde vêm as informações</h2><p className="legenda">São {all.length} fichas. A consulta mais antiga a uma fonte foi em {fmtDay(oldest)}.</p>
    <section className="indices largo procedencia">{counts.map(({ s, n }) => <div key={s}><span>{STATUS[s]}</span><div className="regua"><i style={{ width: n / top * 100 + '%' }} /></div><b>{n}</b></div>)}</section>
    <details className="lista-fontes"><summary>Ver as {uses.size} fontes</summary><ul>{[...uses].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const f = sources.get(id); return f && <li key={id}><button className="link" onClick={() => window.atlas.openSource(f.url)}>{f.title}</button><small>{f.publisher}, {plural(n, 'ficha', 'fichas')}</small></li> })}</ul></details>
    <Pending area={areaById('atualizacoes')!} /></>
}
