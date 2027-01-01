import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, FolderPlus, Plus, Trash2, X } from 'lucide-react'
import type { Entry, SearchHit } from '../../../shared/types'
import { hasItem, MAX_ITEMS, moveItem, newCollection, toggleItem, type Collection, type Item } from '../../../shared/builds'
import { areaById } from '../../../shared/areas'
import { EntryRows, PageHead } from '../components/ui'
import { Field } from '../components/MapPlan'
import { useStore } from '../lib/store'
import { useItems } from '../lib/items'
import { entryPath, go } from '../lib/router'
import { plural } from '../lib/format'

export function Favorites() {
  const { user, byId, act } = useStore(), show = useItems(), [name, setName] = useState('')
  const favs = user.favorites.map(f => byId.get(f.entryId)).filter((e): e is Entry => !!e)
  const notes = user.notes.filter(n => byId.has(n.entryId))
  const maps = [...new Set([...user.marks, ...user.routes].map(x => x.map))].map(s => byId.get('mapa/' + s)).filter((e): e is Entry => !!e)
  const count = (s: string) => [[user.marks.filter(m => m.map === s).length, 'marca', 'marcas'] as const, [user.routes.filter(r => r.map === s).length, 'rota', 'rotas'] as const].filter(x => x[0]).map(([n, a, b]) => plural(n, a, b)).join(' e ')
  const create = async () => { const c = newCollection(name.trim()); await act(window.atlas.saveBuild('collection', c)); go('favoritos/colecao/' + c.id) }
  return <><PageHead title="Favoritos">{areaById('favoritos')!.purpose}</PageHead>
    <section className="colecoes"><h2>Coleções</h2>
      <ul>{[...user.collections].reverse().map(c => { const items = c.items.map(show).filter(x => !!x); return <li key={c.id}><button onClick={() => go('favoritos/colecao/' + c.id)}><b>{c.name}</b><small>{plural(items.length, 'item', 'itens')}</small><span>{items.length ? items.slice(0, 4).map(x => x.title).join(', ') + (items.length > 4 ? '…' : '') : 'Vazia'}</span></button></li> })}</ul>
      {!user.collections.length && <p className="vazio">Junte em um lugar só o que usa em uma situação: armas, guias, marcas, rotas, montagens e squads.</p>}
      <form className="nova" onSubmit={e => { e.preventDefault(); if (name.trim()) create() }}><input value={name} maxLength={60} aria-label="Nome da nova coleção" placeholder="Ex.: Ranqueada em Miramar" onChange={e => setName(e.target.value)} /><button className="btn" disabled={!name.trim()}><FolderPlus size={17} aria-hidden />Criar coleção</button></form></section>
    <div className="duas iguais"><section><h2>Salvos</h2>{favs.length ? <EntryRows items={favs} meta={e => `${areaById(e.area)!.name}, ${e.subtitle}`} /> : <p className="vazio">Nada salvo ainda. Use a estrela nas páginas de armas, mapas, veículos e aulas.</p>}</section>
      <section><h2>Anotações</h2>{notes.length ? <ul className="notas">{notes.map(n => { const e = byId.get(n.entryId)!; return <li key={n.entryId}><button onClick={() => go(entryPath(e))}><b>{e.title}</b><p>{n.text}</p></button></li> })}</ul> : <p className="vazio">Cada página tem um campo de anotação. O que você escrever aparece aqui.</p>}</section></div>
    <h2 className="sub">Marcas e rotas</h2>{maps.length ? <EntryRows items={maps} meta={e => count(e.data.slug)} /> : <p className="vazio">Abra um mapa para marcar pontos e traçar rotas.</p>}</>
}

export function CollectionPage({ id }: { id: string }) {
  const { user } = useStore(), c = user.collections.find(x => x.id === id)
  return c ? <Collected key={id} c={c} /> : <div className="fatal"><h1>Esta coleção não existe mais</h1><p>Ela pode ter sido apagada.</p><button className="btn" onClick={() => go('favoritos')}>Ver Favoritos</button></div>
}
function Collected({ c }: { c: Collection }) {
  const { user, act, toast, byId } = useStore(), show = useItems(), [q, setQ] = useState(''), [hits, setHits] = useState<SearchHit[]>([])
  const save = (n: Collection) => act(window.atlas.saveBuild('collection', n)), items = c.items.map(show).filter(x => !!x), lost = c.items.length - items.length
  useEffect(() => { if (!q.trim()) { setHits([]); return } let live = true; const t = setTimeout(() => window.atlas.search(q).then(h => { if (live) setHits(h.filter(x => x.kind !== 'topic')) }).catch(() => {}), 120); return () => { live = false; clearTimeout(t) } }, [q])
  const add = (i: Item) => { if (c.items.length >= MAX_ITEMS) toast(`Uma coleção vai até ${MAX_ITEMS} itens.`, true); else save(toggleItem(c, i)) }
  const remove = (i: Item, title: string) => { save(toggleItem(c, i)); toast(`${title} saiu da coleção.`, false, () => save(c)) }
  const drop = async () => { await act(window.atlas.deleteBuild(c.id)); go('favoritos'); toast('Coleção apagada. Os itens continuam no Atlas.', false, () => act(window.atlas.saveBuild('collection', c))) }
  const mine: Item[] = [...user.loadouts.map(l => ({ t: 'loadout' as const, id: l.id })), ...user.squads.map(s => ({ t: 'squad' as const, id: s.id })), ...user.routes.map(r => ({ t: 'rota' as const, id: r.id })), ...user.marks.map(m => ({ t: 'marca' as const, id: m.id })), ...user.favorites.map(f => ({ t: 'ficha' as const, id: f.entryId }))]
  const found = q.trim() ? hits.map(h => ({ t: 'ficha' as const, id: h.id })).filter(i => byId.has(i.id)) : mine
  const offer = found.filter(i => !hasItem(c, i)).map(show).filter(x => !!x).slice(0, 8)
  return <div className="colecao"><PageHead title={c.name || 'Sem nome'} aside={<button className="btn" onClick={drop}><Trash2 size={16} aria-hidden />Apagar coleção</button>}>{plural(items.length, 'item', 'itens')}, na ordem que você escolher.</PageHead>
    <div className="colecao-corpo"><section>
      {items.length ? <ol className="guardados">{items.map((x, n) => <li key={x.item.t + x.item.id}><button className="abre" onClick={x.open}><x.icon size={18} aria-hidden /><span><b>{x.title}</b><small>{x.sub}</small></span></button>
        <button className="tirar" title={`Subir ${x.title}`} disabled={!n} onClick={() => save(moveItem(c, x.item, items[n - 1]?.item))}><ArrowUp size={16} aria-hidden /></button><button className="tirar" title={`Descer ${x.title}`} disabled={n === items.length - 1} onClick={() => save(moveItem(c, x.item, items[n + 1]?.item))}><ArrowDown size={16} aria-hidden /></button><button className="tirar" title={`Tirar ${x.title} da coleção`} onClick={() => remove(x.item, x.title)}><X size={17} aria-hidden /></button></li>)}</ol> : <p className="vazio">Coleção vazia. Procure ao lado ou use o botão Coleção nas páginas do Atlas.</p>}
      {lost > 0 && <p className="legenda">{plural(lost, 'item foi apagado', 'itens foram apagados')} do Atlas e não aparece{lost > 1 && 'm'} aqui. <button className="link" onClick={() => save({ ...c, items: items.map(x => x.item) })}>Limpar</button></p>}</section>
      <aside><Field label="Nome" value={c.name} max={60} onSave={name => save({ ...c, name })} /><Field label="Observações" value={c.note} max={2000} area onSave={note => save({ ...c, note })} />
        <section><h2>Acrescentar</h2><input type="search" className="procurar" value={q} aria-label="Procurar no Atlas para acrescentar" placeholder="Procurar no Atlas" onChange={e => setQ(e.target.value)} />
          {offer.length ? <ul className="ofertas">{offer.map(x => <li key={x.item.t + x.item.id}><button title={`Acrescentar ${x.title}`} onClick={() => add(x.item)}><Plus size={16} aria-hidden /><span><b>{x.title}</b><small>{x.sub}</small></span></button></li>)}</ul> : <p className="vazio">{q.trim() ? 'Nada novo com esse nome.' : 'O que você salvar, marcar ou montar aparece aqui.'}</p>}</section></aside></div></div>
}
