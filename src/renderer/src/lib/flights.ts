import { useSyncExternalStore } from 'react'
import type { FlownRow, ImportState } from '../../../shared/flight'

/** As partidas importadas são pedidas uma vez e guardadas aqui; a importação continua mesmo se a tela mudar. */
let data: { rows: FlownRow[] | null; im: ImportState; failed: boolean } = { rows: null, failed: false, im: { phase: 'parado', done: 0, total: 0, added: 0, skipped: 0, bytes: 0, message: '', key: false } }
const subs = new Set<() => void>(), put = (p: Partial<typeof data>) => { data = { ...data, ...p }; subs.forEach(f => f()) }
let asked = false
export const loadFlights = async () => { asked = true; try { const [rows, im] = await Promise.all([window.atlas.flights(), window.atlas.importState()]); put({ rows, im, failed: false }) } catch { asked = false; put({ failed: true, rows: data.rows ?? [] }) } }
export const useFlights = () => useSyncExternalStore(f => { subs.add(f); if (!asked) loadFlights(); return () => { subs.delete(f) } }, () => data)
export const setKey = async (k: string) => put({ im: await window.atlas.importKey(k) })
export const forgetKey = async () => put({ im: await window.atlas.importForget() })
export const clearFlights = async () => put({ rows: await window.atlas.clearFlights() })
export async function startImport(q: { own: boolean; map: string; size: number }) {
  if (data.im.phase === 'importando') return
  put({ im: { ...data.im, phase: 'importando', done: 0, total: 0, added: 0, skipped: 0, bytes: 0, message: '' } })
  const t = setInterval(() => window.atlas.importState().then(im => { if (im.phase === 'importando') put({ im }) }).catch(() => {}), 500)
  try { const im = await window.atlas.importStart(q); put({ im, rows: await window.atlas.flights() }) }
  catch { put({ im: { ...data.im, phase: 'erro', message: 'A importação falhou. Os detalhes estão no log do aplicativo.' } }) }
  finally { clearInterval(t) }
}
