import { Check } from 'lucide-react'
import type { Track } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { PageHead, Pending } from '../components/ui'
import { DrillsTab, PlanTab, ProgressTab } from './Training'
import { Filter } from './Tables'
import { useStore } from '../lib/store'
import { go } from '../lib/router'

export const LEVELS = ['', 'Iniciante', 'Intermediário', 'Avançado', 'Competitivo']
export function TrackBar({ track }: { track: Track }) {
  const done = new Set(useStore().user.progress.map(p => p.entryId))
  const n = track.modules.filter(m => m.entryId && done.has(m.entryId)).length, ready = track.modules.filter(m => m.entryId).length
  return <div className="barra-trilha"><div aria-hidden>{track.modules.map((m, i) => <i key={i} className={!m.entryId ? 'falta' : done.has(m.entryId) ? 'feito' : ''} />)}</div><small>{n} de {ready} aulas prontas concluídas</small></div>
}
const TABS: [string, string][] = [['trilhas', 'Trilhas'], ['plano', 'Meu plano'], ['exercicios', 'Exercícios'], ['progresso', 'Progresso']]
export const isTab = (s: string) => TABS.some(t => t[0] === s)
export function Academy({ tab = 'trilhas' }: { tab?: string }) {
  return <><PageHead title="Academia">{areaById('academia')!.purpose}</PageHead><Filter value={tab} set={t => go(t === 'trilhas' ? 'academia' : 'academia/' + t)} options={TABS} />
    <div className="aba">{tab === 'plano' ? <PlanTab /> : tab === 'exercicios' ? <DrillsTab /> : tab === 'progresso' ? <ProgressTab /> : <Tracks />}</div></>
}
function Tracks() {
  const { tracks, byId, user } = useStore()
  const done = new Set(user.progress.map(p => p.entryId))
  return <><div className="trilhas-duas">{tracks.map(t => { let level = 0; return <section key={t.id}><h2>{t.title}</h2><p>{t.goal}</p><TrackBar track={t} />
      <ol>{t.modules.map((m, i) => { const e = m.entryId ? byId.get(m.entryId) : null, head = m.level !== level; level = m.level; return <li key={i} className={e ? '' : 'falta'}>{head && <h3>{LEVELS[m.level]}</h3>}
        {e ? <button onClick={() => go('academia/' + e.id)}><i className={done.has(e.id) ? 'feito' : ''}>{done.has(e.id) && <Check size={14} aria-label="Concluída" />}</i><span><b>{m.title}</b><small>{e.data.minutes} minutos</small></span></button>
          : <div><i /><span><b>{m.title}</b><small>Em preparação</small></span></div>}</li> })}</ol></section> })}</div>
    <Pending area={areaById('academia')!} /></>
}
