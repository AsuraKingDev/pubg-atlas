import { useSyncExternalStore } from 'react'
import type { UpdateState } from '../../../shared/release'
import { go } from './router'

let state: UpdateState = { phase: 'parado', release: null, got: 0, message: '', done: '' }
const subs = new Set<() => void>(), put = (s: UpdateState) => { state = s; subs.forEach(f => f()) }
export const useUpdate = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => state)
const keep = async (p: Promise<UpdateState>) => { try { put(await p) } catch { put({ ...state, phase: 'erro', message: 'A atualização falhou. Os detalhes estão no log do aplicativo.' }) } }

export const firstState = () => keep(window.atlas.updateState())
/** `quiet` é a busca ao abrir: sem internet, não mostra erro de algo que ninguém pediu. */
export const checkApp = async (quiet?: boolean) => { put({ ...state, phase: 'procurando' }); await keep(window.atlas.updateCheck()); if (quiet && state.phase === 'erro') put({ ...state, phase: 'parado', message: '' }) }
export const cancelApp = () => { window.atlas.updateCancel() }
/** Um clique: baixa, confere e instala. Dá para continuar usando o Atlas durante o download. */
export async function updateApp() {
  put({ ...state, phase: 'baixando', got: 0 })
  const t = setInterval(() => window.atlas.updateState().then(s => { if (s.phase === 'baixando') put(s) }).catch(() => {}), 400)
  await keep(window.atlas.updateDownload()); clearInterval(t)
  if (state.phase !== 'pronta') return
  // Sair da tela atual grava a anotação que ainda estiver sendo escrita.
  go('configuracoes'); put({ ...state, phase: 'instalando' })
  setTimeout(() => keep(window.atlas.updateInstall()), 900)
}
