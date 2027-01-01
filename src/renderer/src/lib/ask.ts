import { useMemo, useSyncExternalStore } from 'react'
import { answer, type Answer, type Detail, type Knowledge } from '../../../shared/assistant'
import { useStore } from './store'
import { go } from './router'

/** A conversa fica na memória enquanto o aplicativo está aberto. As respostas são refeitas a partir das perguntas. */
interface Talk { turns: { id: number; q: string }[]; detail: Detail | null }
let talk: Talk = { turns: [], detail: null }, n = 0
const subs = new Set<() => void>()
const put = (t: Partial<Talk>) => { talk = { ...talk, ...t }; subs.forEach(f => f()) }
const useTalk = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => talk)
const KEEP = 20

export function useAsk() {
  const { act } = useStore()
  return (text: string) => {
    const q = text.trim().slice(0, 300); if (!q) return
    put({ turns: [...talk.turns, { id: ++n, q }].slice(-KEEP) }); act(window.atlas.saveQuestion(q)); go('assistente')
  }
}
export interface Turn { id: number; q: string; a: Answer }
/** Da resposta mais nova à mais antiga. */
export function useConversation() {
  const { byId, ballistics, rotation, user, unread } = useStore(), t = useTalk()
  const detail: Detail = t.detail ?? (['avancado', 'competitivo'].includes(user.settings.level) ? 'tecnica' : 'simples')
  const entries = useMemo(() => [...byId.values()], [byId])
  const turns = useMemo(() => {
    const k: Knowledge = { entries, ballistics, rotation, region: user.settings.region, now: new Date(), unread }, out: Turn[] = []
    for (const x of t.turns) out.push({ ...x, a: answer(k, x.q, detail, out.at(-1)?.a.ctx) })
    return out.reverse()
  }, [t.turns, detail, entries, ballistics, rotation, user.settings.region, unread])
  return { turns, detail, setDetail: (d: Detail) => put({ detail: d }), clear: () => put({ turns: [] }) }
}
