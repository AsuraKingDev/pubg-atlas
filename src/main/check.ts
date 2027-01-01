import { net } from 'electron'
import type { Entry, UpdateData } from '../shared/types'
import { joinNotes, mentionsIn, missingFrom, noteLines, readSite, readSteam, SITE_LIST, STEAM_LIST, type CheckResult, type Note } from '../shared/updates'
import { log } from './log'

const MAX = 6_000_000, WAIT = 20_000
/** Endereços trocados só nos testes. */
const list = { site: process.env.ATLAS_CHECK_SITE ?? SITE_LIST, steam: process.env.ATLAS_CHECK_STEAM ?? STEAM_LIST }

async function read(url: string): Promise<string> {
  let r: Response
  try { r = await net.fetch(url, { signal: AbortSignal.timeout(WAIT), credentials: 'omit', headers: { 'User-Agent': 'Mozilla/5.0 PUBG-Atlas' } }) }
  catch (e) { throw new Error((e as Error).name === 'TimeoutError' ? 'Demorou demais para responder' : 'Sem conexão com o endereço') }
  if (!r.ok) throw new Error(`Respondeu com erro ${r.status}`)
  const text = await r.text()
  if (text.length > MAX) throw new Error('Resposta grande demais')
  return text
}
let running: Promise<CheckResult> | null = null
/** Lê as listas de notas oficiais e compara com a base. Nunca altera o conteúdo. */
export const checkUpdates = (updates: Entry<UpdateData>[], entries: () => Entry[]) => running ??= run(updates, entries).finally(() => { running = null })
async function run(updates: Entry<UpdateData>[], entries: () => Entry[]): Promise<CheckResult> {
  const grab = async (url: string, parse: (t: string) => Note[]) => { try { return { notes: parse(await read(url)), state: 'ok' } } catch (e) { log('erro', `Verificação: ${url}`, e); return { notes: [] as Note[], state: e instanceof SyntaxError ? 'A resposta mudou de formato' : (e as Error).message } } }
  const [site, steam] = await Promise.all([grab(list.site, readSite), grab(list.steam, readSteam)])
  const found = joinNotes(site.notes, steam.notes), missing = missingFrom(found, updates.map(u => u.data.version)).slice(0, 6)
  return { at: new Date().toISOString(), origins: { site: site.state, steam: steam.state }, latest: found[0] ?? null,
    missing: await Promise.all(missing.map(async n => {
      if (!site.notes.some(s => s.url === n.url)) return { ...n, mentions: null }
      try { return { ...n, mentions: mentionsIn(noteLines(await read(process.env.ATLAS_CHECK_SITE ? new URL(n.url.split('/').pop()!, process.env.ATLAS_CHECK_SITE).href : n.url)), entries()) } }
      catch (e) { log('erro', `Nota ${n.version}`, e); return { ...n, mentions: null } }
    })) }
}
