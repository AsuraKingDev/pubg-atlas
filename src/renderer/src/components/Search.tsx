import { useEffect, useRef, useState } from 'react'
import { Search as Lupa } from 'lucide-react'
import type { SearchHit } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { go } from '../lib/router'
import { normalize } from '../../../shared/query'
import { plural } from '../lib/format'
import { useStore } from '../lib/store'
import { useAsk } from '../lib/ask'
import { ICONS } from './ui'

const GROUPS: [SearchHit['kind'], string][] = [['collection', 'Suas coleções'], ['lesson', 'Aulas'], ['drill', 'Exercícios'], ['spots', 'Drops e locais'], ['guide', 'Guias'], ['weapon', 'Armas'], ['attachment', 'Acessórios'], ['throwable', 'Granadas'], ['map', 'Mapas'], ['vehicle', 'Veículos'], ['update', 'Atualizações'], ['topic', 'O Atlas ainda não tem']]
const EXAMPLES = ['Qual arma tem melhor desempenho a longa distância?', 'Onde encontrar veículos em Erangel?', 'Quais mapas caem na ranqueada?', 'Quanto tempo leva para a zona fechar?', 'Quantos tiros de AKM para derrubar com colete 2?']

export function Search() {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [hits, setHits] = useState<SearchHit[] | null>(null), [sel, setSel] = useState(0)
  const { user } = useStore(), ask = useAsk(), AskIcon = ICONS.assistente
  const input = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!q.trim()) { setHits(null); return }
    let live = true
    const t = setTimeout(() => window.atlas.search(q).then(h => { if (live) { setHits(h); setSel(h.length ? 0 : -1) } }).catch(() => live && (setHits([]), setSel(-1))), 90)
    return () => { live = false; clearTimeout(t) }
  }, [q])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey && e.key.toLowerCase() === 'k') || (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea,select'))) { e.preventDefault(); input.current?.focus(); input.current?.select() } }
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('keydown', key); addEventListener('pointerdown', down)
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', down) }
  }, [])
  // A ordem dos grupos segue o melhor resultado de cada um; o que falta fica por último.
  const word = normalize(q.trim()), own: SearchHit[] = hits && word.length > 2 ? user.collections.filter(c => normalize(c.name).includes(word)).map(c => ({ kind: 'collection', id: 'colecao/' + c.id, area: 'favoritos', title: c.name, subtitle: '', summary: plural(c.items.length, 'item', 'itens') }) as SearchHit) : []
  const groups = GROUPS.map(([k, n]) => ({ k, n, items: [...own, ...hits ?? []].filter(h => h.kind === k).slice(0, 6) })).filter(g => g.items.length)
    .sort((a, b) => a.k === 'topic' ? 1 : b.k === 'topic' ? -1 : hits!.indexOf(a.items[0]) - hits!.indexOf(b.items[0]))
  const flat = groups.flatMap(g => g.items)
  const toAssistant = () => { setOpen(false); setQ(''); input.current?.blur(); ask(q) }
  const choose = (h?: SearchHit) => { if (!h) return; setOpen(false); setQ(''); input.current?.blur(); go(h.kind === 'topic' ? h.area : `${h.area}/${h.id}`) }
  useEffect(() => { document.getElementById('achado-' + sel)?.scrollIntoView({ block: 'nearest' }) }, [sel])
  return (
    <div className="busca" ref={box} onBlur={e => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <Lupa size={18} aria-hidden />
      <input ref={input} value={q} placeholder="Pergunte ou busque em todo o Atlas" aria-label="Buscar em todo o Atlas" role="combobox" aria-expanded={open} aria-controls="achados" aria-activedescendant={hits ? 'achado-' + sel : undefined}
        onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, flat.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, -1)) }
          else if (e.key === 'Enter') { if (sel === -1 && hits && q.trim()) toAssistant(); else choose(flat[sel]) }
          else if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
        }} />
      <kbd>Ctrl K</kbd>
      {open && <div className="achados" id="achados" role="listbox">
        {!hits ? <div className="exemplos"><p>Experimente perguntar</p>{EXAMPLES.map(x => <button key={x} onClick={() => { setQ(x); input.current?.focus() }}>{x}</button>)}</div>
          : <><button id="achado--1" className="perguntar-la" role="option" aria-selected={sel === -1} onPointerMove={() => setSel(-1)} onClick={toAssistant}><AskIcon size={16} aria-hidden /><span><b>Perguntar ao Assistente</b><small>{q}</small></span></button>
          {!flat.length ? <p className="vazio">Nenhuma ficha encontrada para "{q}". Tente o nome da arma, do mapa ou do assunto.</p>
          : groups.map(g => <section key={g.k} className={g.k}><h3>{g.n}</h3>{g.items.map(h => { const n = flat.indexOf(h), I = ICONS[h.area]; return (
            <button key={h.id} id={'achado-' + n} role="option" aria-selected={n === sel} onPointerMove={() => setSel(n)} onClick={() => choose(h)}>
              <I size={16} aria-hidden /><span><b>{h.title}</b><small>{h.kind === 'topic' ? `${areaById(h.area)?.name}. ${h.summary}` : h.summary}</small></span></button>) })}</section>)}</>}
      </div>}
    </div>
  )
}
