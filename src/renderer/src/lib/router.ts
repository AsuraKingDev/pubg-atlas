import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

/** Rotas: #/area ou #/area/id/da/entrada */
const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'painel'
let route = read()
const subs = new Set<() => void>()
const scroll = new Map<string, number>()
const main = () => document.getElementById('conteudo')

addEventListener('hashchange', () => {
  const next = read()
  if (next === route) return
  const old = route
  scroll.set(old, main()?.scrollTop ?? 0)
  const apply = () => {
    route = next
    flushSync(() => subs.forEach(f => f()))
    main()?.scrollTo({ top: returning ? scroll.get(next) ?? 0 : 0, behavior: 'instant' })
    returning = false
  }
  const still = document.documentElement.dataset.motion === 'off'
  if (still || !document.startViewTransition) return apply()
  document.documentElement.dataset.dir = next.split('/').length > old.split('/').length ? 'dentro' : next.split('/').length < old.split('/').length ? 'fora' : 'lado'
  document.startViewTransition(apply)
})
let returning = false
export const go = (to: string) => { location.hash = '#/' + to }
export const back = () => { returning = true; history.back() }
export const useRoute = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => route)
/** arma/m416 vira armas/arma/m416, para a navegação saber a área. */
export const entryPath = (e: { id: string; area: string }) => `${e.area}/${e.id}`
