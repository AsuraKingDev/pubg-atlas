import { useMemo } from 'react'
import { Backpack, Route, Users, type LucideIcon } from 'lucide-react'
import type { Item } from '../../../shared/builds'
import { areaById } from '../../../shared/areas'
import { MARK_KINDS, ROUTE_KINDS } from '../../../shared/plan'
import { ICONS } from '../components/ui'
import { entryPath, go } from './router'
import { useStore } from './store'

/** O que a próxima tela deve abrir já escolhido. Quem usa, limpa. */
export const want = { mark: '', route: '', build: '' }
export interface Shown { item: Item; icon: LucideIcon; title: string; sub: string; open: () => void }
/** Transforma um item guardado no que aparece na tela. Devolve null se ele foi apagado ou saiu da base. */
export function useItems() {
  const { byId, user } = useStore()
  return useMemo(() => {
    const marks = new Map(user.marks.map(m => [m.id, m])), routes = new Map(user.routes.map(r => [r.id, r])), loads = new Map(user.loadouts.map(l => [l.id, l])), squads = new Map(user.squads.map(s => [s.id, s]))
    const map = (s: string) => byId.get('mapa/' + s)?.title ?? s, gun = (id: string) => byId.get(id)?.title
    return (item: Item): Shown | null => {
      if (item.t === 'ficha') { const e = byId.get(item.id); return e ? { item, icon: ICONS[e.area], title: e.title, sub: `${areaById(e.area)!.name}, ${e.subtitle}`, open: () => go(entryPath(e)) } : null }
      if (item.t === 'marca') { const m = marks.get(item.id); return m ? { item, icon: ICONS.mapas, title: m.name || MARK_KINDS[m.kind].name, sub: `Sua marca em ${map(m.map)}`, open: () => { want.mark = m.id; go('mapas/mapa/' + m.map) } } : null }
      if (item.t === 'rota') { const r = routes.get(item.id); return r ? { item, icon: Route, title: r.name || 'Rota sem nome', sub: `Sua rota ${ROUTE_KINDS[r.kind].name.toLowerCase()} em ${map(r.map)}`, open: () => { want.route = r.id; go('mapas/mapa/' + r.map) } } : null }
      if (item.t === 'loadout') { const l = loads.get(item.id); return l ? { item, icon: Backpack, title: l.name || 'Montagem sem nome', sub: `Montagem: ${l.guns.map(g => gun(g.w)).filter(Boolean).join(' e ')}`, open: () => { want.build = l.id; go('ferramentas/guia/loadout') } } : null }
      const s = squads.get(item.id); return s ? { item, icon: Users, title: s.name || 'Squad sem nome', sub: `Squad de ${s.players.length}`, open: () => { want.build = s.id; go('ferramentas/guia/planejador-de-squad') } } : null
    }
  }, [byId, user.marks, user.routes, user.loadouts, user.squads])
}
