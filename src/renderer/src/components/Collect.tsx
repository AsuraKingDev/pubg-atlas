import { useRef, useState } from 'react'
import { FolderPlus } from 'lucide-react'
import { hasItem, MAX_ITEMS, newCollection, toggleItem, type Collection, type Item } from '../../../shared/builds'
import { useStore } from '../lib/store'
import { go } from '../lib/router'

/** Botão que põe um item em uma ou mais coleções. A janela é um <dialog>, então funciona também com o mapa em tela cheia. */
export function Collect({ item, name, small }: { item: Item; name: string; small?: boolean }) {
  const { user, act, toast } = useStore(), box = useRef<HTMLDialogElement>(null), [fresh, setFresh] = useState(''), [open, setOpen] = useState(false)
  const inside = user.collections.filter(c => hasItem(c, item)), save = (c: Collection) => act(window.atlas.saveBuild('collection', c))
  const create = () => { save({ ...newCollection(fresh.trim()), items: [item] }); setFresh('') }
  return <><button className={small ? 'tirar' : 'btn'} title={small ? `Pôr ${name} em uma coleção` : undefined} onClick={() => { setOpen(true); requestAnimationFrame(() => box.current?.showModal()) }}><FolderPlus size={small ? 16 : 17} aria-hidden />{!small && (inside.length ? `Em ${inside.length} ${inside.length === 1 ? 'coleção' : 'coleções'}` : 'Coleção')}</button>
    {open && <dialog ref={box} className="colecionar" aria-label={`Coleções com ${name}`} onClose={() => setOpen(false)} onKeyDown={e => e.nativeEvent.stopPropagation()} onClick={e => { e.stopPropagation(); if (e.target === box.current) box.current?.close() }}>
      <div><h2>{name}</h2>
        {user.collections.length ? <ul>{[...user.collections].reverse().map(c => <li key={c.id}><label className="chave"><input type="checkbox" checked={hasItem(c, item)} onChange={() => { if (!hasItem(c, item) && c.items.length >= MAX_ITEMS) toast(`Uma coleção vai até ${MAX_ITEMS} itens.`, true); else save(toggleItem(c, item)) }} /><span>{c.name}</span></label><button className="link" onClick={() => { box.current?.close(); go('favoritos/colecao/' + c.id) }}>Abrir</button></li>)}</ul> : <p className="vazio">Você ainda não tem coleções. Dê um nome para criar a primeira.</p>}
        <form onSubmit={e => { e.preventDefault(); if (fresh.trim()) create() }}><input value={fresh} maxLength={60} aria-label="Nome da nova coleção" placeholder="Nova coleção" onChange={e => setFresh(e.target.value)} /><button className="btn" disabled={!fresh.trim()}>Criar e guardar</button></form>
        <button className="btn forte" onClick={() => box.current?.close()}>Pronto</button></div></dialog>}</>
}
