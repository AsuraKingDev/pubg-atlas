import type { EntryType } from '../../../shared/types'
import { AREAS, areaById } from '../../../shared/areas'
import { ICONS, PageHead, Pending } from '../components/ui'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { plural } from '../lib/format'

export function Encyclopedia() {
  const { list, byId } = useStore()
  const have = AREAS.filter(a => a.type), miss = AREAS.filter(a => a.pending.length && a.id !== 'enciclopedia')
  return <><PageHead title="Enciclopédia">{plural(byId.size, 'item', 'itens')} na base, todos com fonte e data.</PageHead>
    <ul className="indice">{have.map(a => { const items = list(a.type as EntryType).filter(e => a.type !== 'guide' || e.area === a.id), I = ICONS[a.id], show = items.slice(0, 8); return <li key={a.id}><h2><button onClick={() => go(a.id)}><I size={20} aria-hidden />{a.name}<small>{items.length}</small></button></h2>
      <p>{show.map(e => <button key={e.id} className="chip" onClick={() => go(entryPath(e))}>{e.title}</button>)}{items.length > show.length && <button className="link" onClick={() => go(a.id)}>Ver todos</button>}</p></li> })}</ul>
    <Pending area={areaById('enciclopedia')!} title="Próximos assuntos da Enciclopédia" />
    <section className="faltam"><h2>Em outras áreas</h2><ul>{miss.map(a => <li key={a.id}><button className="link" onClick={() => go(a.id)}>{a.name}</button><small>{a.pending.map(p => p.title).join('; ')}</small></li>)}</ul></section></>
}
