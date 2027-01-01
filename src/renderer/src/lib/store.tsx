import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Situation, Skill } from '../../../shared/training'
import type { Ballistics } from '../../../shared/ballistics'
import { pendingOf, unreadBy, type CheckResult, type Missing } from '../../../shared/updates'
import type { AppInfo, Entry, EntryType, Rotation, Source, Track, UpdateData, UserState } from '../../../shared/types'

const TYPES: EntryType[] = ['weapon', 'vehicle', 'map', 'lesson', 'update', 'spots', 'attachment', 'throwable', 'guide', 'drill']
interface Store {
  info: AppInfo; user: UserState; rotation: Rotation | null; tracks: Track[]; skills: Skill[]; situations: Situation[]; ballistics: Ballistics | null
  byId: Map<string, Entry>; list: (t: EntryType) => Entry[]; sources: Map<string, Source>
  /** Executa uma ação no banco e atualiza a tela com o estado gravado. */
  act: (p: Promise<UserState>) => Promise<void>
  reload: () => Promise<void>
  /** Notas oficiais que a base ainda não tem, da mais nova à mais antiga, e as fichas que elas citam. */
  pending: Missing[]; unread: Map<string, string[]>
  checking: boolean; attempt: CheckResult | null; runCheck: () => Promise<void>
  toast: (m: string, bad?: boolean, undo?: () => void) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

type Loaded = Pick<Store, 'info' | 'rotation' | 'tracks' | 'skills' | 'situations' | 'ballistics' | 'byId' | 'sources'> & { user: UserState }
async function load(): Promise<Loaded> {
  const a = window.atlas
  const [info, user, rotation, tracks, skills, situations, ballistics, sources, ...lists] = await Promise.all([a.info(), a.user(), a.document<Rotation>('rotation'), a.document<Track[]>('tracks'), a.document<Skill[]>('skills'), a.document<Situation[]>('situations'), a.document<Ballistics>('ballistics'), a.sources(), ...TYPES.map(t => a.entries(t))])
  return { info, user, rotation, tracks: tracks ?? [], skills: skills ?? [], situations: situations ?? [], ballistics, sources: new Map(sources.map(s => [s.id, s])), byId: new Map(lists.flat().map(e => [e.id, e])) }
}
/** Mantém o objeto antigo nas partes que não mudaram, para o mapa e as listas não se redesenharem a cada ação. */
function keepSame(old: UserState, next: UserState): UserState {
  const o = { ...next } as any
  for (const k in o) if (JSON.stringify(o[k]) === JSON.stringify((old as any)[k])) o[k] = (old as any)[k]
  return o
}
export function StoreProvider({ children }: { children: ReactNode }) {
  const [d, setD] = useState<Loaded | null>(null)
  const [fail, setFail] = useState('')
  const [toastMsg, setToast] = useState<{ m: string; bad?: boolean; undo?: () => void; n: number } | null>(null)
  const toast = useCallback((m: string, bad?: boolean, undo?: () => void) => setToast({ m, bad, undo, n: Date.now() }), [])
  const reload = useCallback(async () => { setD(await load()) }, [])
  useEffect(() => { reload().catch(e => setFail(String(e?.message ?? e))) }, [reload])
  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToast(null), toastMsg.bad || toastMsg.undo ? 8000 : 3500); return () => clearTimeout(t) }, [toastMsg])
  const act = useCallback(async (p: Promise<UserState>) => {
    try { const user = await p; setD(x => x && { ...x, user: keepSame(x.user, user) }) } catch { toast('Não foi possível salvar. Os detalhes estão no log do aplicativo.', true) }
  }, [toast])
  const [checking, setChecking] = useState(false), [attempt, setAttempt] = useState<CheckResult | null>(null)
  const runCheck = useCallback(async () => {
    setChecking(true)
    try { const { result, user } = await window.atlas.checkUpdates(); setAttempt(result); setD(x => x && { ...x, user: keepSame(x.user, user) }) } catch { toast('A verificação falhou. Os detalhes estão no log do aplicativo.', true) }
    finally { setChecking(false) }
  }, [toast])
  const auto = useRef(false), ready = !!d
  useEffect(() => {
    if (!d || auto.current) return
    auto.current = true
    if (d.user.settings.autoCheck && (!d.user.check || Date.now() - Date.parse(d.user.check.at) > 86_400_000)) runCheck()
  }, [ready, runCheck])
  const check = d?.user.check ?? null, byId = d?.byId, seen = JSON.stringify(check?.missing ?? [])
  const unread = useMemo(() => unreadBy(check, [...byId?.values() ?? []].filter(e => e.type === 'update') as Entry<UpdateData>[]), [seen, byId])
  const value = useMemo(() => {
    if (!d) return null
    const all = [...d.byId.values()]
    return { ...d, list: (t: EntryType) => all.filter(e => e.type === t), act, reload, toast, checking, attempt, runCheck, pending: pendingOf(d.user.check, all.filter(e => e.type === 'update') as Entry<UpdateData>[]), unread }
  }, [d, act, reload, toast, checking, attempt, runCheck, unread])
  if (fail) return <div className="fatal"><h1>O Atlas não carregou a base</h1><p>{fail}</p><button className="btn" onClick={() => { setFail(''); reload().catch(e => setFail(String(e?.message ?? e))) }}>Tentar de novo</button></div>
  if (!value) return null
  return <Ctx.Provider value={value}>{children}
    <div className="toast-area" role="status">{toastMsg && <div key={toastMsg.n} className={'toast' + (toastMsg.bad ? ' ruim' : '')}>{toastMsg.m}{toastMsg.undo && <button onClick={() => { toastMsg.undo!(); setToast(null) }}>Desfazer</button>}</div>}</div>
  </Ctx.Provider>
}
