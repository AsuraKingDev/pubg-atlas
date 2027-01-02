import { net, safeStorage } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Worker } from 'node:worker_threads'
import type { Entry, MapData } from '../shared/types'
import { PLAYER, TYPES, type Flown, type ImportState, type readTelemetry } from '../shared/flight'
import type { UserDb } from './db/user'
import { log } from './log'
import createReader from './reader?nodeWorker'

/** Endereço trocado só nos testes, e só para este computador. */
const local = /^http:\/\/127\.0\.0\.1:\d+$/.exec(process.env.ATLAS_PUBG_API ?? '')?.[0]
const API = local ?? 'https://api.pubg.com', WAIT = 60_000, MAX = 80_000_000
export const KEY_SITE = 'https://developer.pubg.com/'
/** Erro com texto pronto para a tela. */
class Say extends Error {}
type Read = ReturnType<typeof readTelemetry>
export interface Ask { own: boolean; player: string; shard: 'steam' | 'kakao'; map: string; size: number }

/** Busca partidas terminadas na API oficial. Nunca lê o jogo nem fala com ele. */
export class Importer {
  private s: ImportState = { phase: 'parado', done: 0, total: 0, added: 0, skipped: 0, bytes: 0, message: '', key: false }
  private stop: AbortController | null = null
  private file: string
  /** Sem cofre do sistema, a chave vale só até fechar o Atlas. */
  private memory: string | null = null
  constructor(dir: string, private user: UserDb, private maps: () => Entry<MapData>[]) { this.file = join(dir, 'chave-pubg.bin') }
  state = (): ImportState => ({ ...this.s, key: this.memory !== null || existsSync(this.file) })
  private set(p: Partial<ImportState>) { this.s = { ...this.s, ...p } }

  setKey(k: string): ImportState {
    const key = k.trim()
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key) || key.length > 2000) { this.set({ phase: 'erro', message: 'Isso não parece uma chave da API. Ela é longa e tem dois pontos finais no meio.' }); return this.state() }
    if (safeStorage.isEncryptionAvailable()) { writeFileSync(this.file, safeStorage.encryptString(key)); this.memory = null } else this.memory = key
    this.set({ phase: 'parado', message: '' }); return this.state()
  }
  clearKey(): ImportState { this.cancel(); rmSync(this.file, { force: true }); this.memory = null; this.set({ phase: 'parado', message: '' }); return this.state() }
  private key(): string {
    if (this.memory) return this.memory
    if (!existsSync(this.file)) throw new Say('Guarde a sua chave da API primeiro.')
    try { return safeStorage.decryptString(readFileSync(this.file)) } catch { throw new Say('A chave guardada não abre neste computador. Apague e cole de novo.') }
  }
  cancel() { this.stop?.abort() }

  private async get(path: string, signal: AbortSignal, key?: string, again = true): Promise<any> {
    let r: Response
    try { r = await net.fetch(API + path, { signal: AbortSignal.any([signal, AbortSignal.timeout(WAIT)]), credentials: 'omit', cache: 'no-store', headers: { 'User-Agent': 'PUBG-Atlas', Accept: 'application/vnd.api+json', ...(key && { Authorization: `Bearer ${key}` }) } }) }
    catch (e) { if (signal.aborted) throw e; throw new Say('Não consegui falar com a API do PUBG. Confira a internet e tente de novo.') }
    if (r.status === 429 && again) {
      const until = Number(r.headers.get('X-RateLimit-Reset')) * 1000 - Date.now()
      await pause(Math.min(65_000, Math.max(1000, Number.isFinite(until) ? until + 500 : 61_000)), signal)
      return this.get(path, signal, key, false)
    }
    if (r.status === 401 || r.status === 403) throw new Say('A API recusou a chave. Confira se ela foi copiada inteira.')
    if (r.status === 429) throw new Say('A API pediu para esperar: são 10 consultas por minuto. Tente de novo daqui a pouco.')
    if (r.status === 404) return null
    if (!r.ok) throw new Say(`A API do PUBG respondeu com erro ${r.status}. Tente mais tarde.`)
    return r.json()
  }

  async start(q: Ask): Promise<ImportState> {
    if (this.stop) return this.state()
    const stop = this.stop = new AbortController(), { signal } = stop
    this.set({ phase: 'importando', done: 0, total: 0, added: 0, skipped: 0, bytes: 0, message: '' })
    let reader: Worker | null = null
    try {
      const key = this.key(), known = this.user.flownIds(); let ids: string[], account: string | null = null
      if (q.own) {
        if (!PLAYER.test(q.player)) throw new Say('Escreva o seu nome no jogo.')
        const p = (await this.get(`/shards/${q.shard}/players?filter[playerNames]=${encodeURIComponent(q.player)}`, signal, key))?.data?.[0]
        if (!p) throw new Say(`A API não achou ${q.player}. Maiúsculas e minúsculas contam, e a plataforma precisa estar certa.`)
        account = p.id; ids = idsOf(p.relationships?.matches?.data).filter(i => known.get(i) !== 'minha')
      } else ids = shuffle(idsOf((await this.get(`/shards/${q.shard}/samples`, signal, key))?.data?.relationships?.matches?.data).filter(i => !known.has(i)))
      const goal = q.own ? ids.length : Math.min(q.size, ids.length), limit = q.own ? ids.length : Math.min(ids.length, q.size * 15)
      this.set({ total: goal })
      const maps = this.maps(), read = (reader = createReader({})) && talk(reader); let next = 0, last: unknown = null, failed = 0
      const work = async () => {
        while (!signal.aborted && next < limit && this.s.added < goal) {
          const id = ids[next++]
          try {
            const got = await this.one(id, q, account, maps, signal, read)
            if (got && (q.own || this.s.added < goal)) { this.user.saveFlown(got); this.set({ added: this.s.added + 1 }) } else this.set({ skipped: this.s.skipped + 1 })
          } catch (e) {
            if (signal.aborted) return
            log('erro', `Partida ${id}`, e); last = e; failed++; this.set({ skipped: this.s.skipped + 1 })
            // Uma partida ruim não para as outras; várias seguidas sem nenhuma boa, sim.
            if (failed >= 5 && !this.s.added) { next = limit; return }
          }
          this.set({ done: q.own ? this.s.done + 1 : this.s.added })
        }
      }
      await Promise.all([work(), work(), work()])
      const n = this.s.added, s = n === 1 ? '1 partida importada' : `${n} partidas importadas`
      if (signal.aborted) this.set({ phase: 'pronto', message: `Importação interrompida. ${s}.` })
      else if (!n && failed) throw last
      else this.set({ phase: 'pronto', message: n ? `${s}.` : q.own ? 'Nenhuma partida nova. A API só guarda os últimos 14 dias.' : 'Nenhuma partida nova com essa escolha. A amostra da KRAFTON muda uma vez por dia.' })
    } catch (e) {
      if (signal.aborted) this.set({ phase: 'pronto', message: 'Importação interrompida.' })
      else { log('erro', 'Importação de partidas', e); this.set({ phase: 'erro', message: e instanceof Say ? e.message : 'A importação falhou. Os detalhes estão no log do aplicativo.' }) }
    } finally { reader?.terminate(); this.stop = null }
    return this.state()
  }

  private async one(id: string, q: Ask, account: string | null, maps: Entry<MapData>[], signal: AbortSignal, read: ReturnType<typeof talk>): Promise<Flown | null> {
    const m = await this.get(`/shards/${q.shard}/matches/${id}`, signal), a = m?.data?.attributes
    const map = maps.find(x => x.data.apiName === (a?.mapName === 'Erangel_Main' ? 'Baltic_Main' : a?.mapName))
    if (!a || !map || a.isCustomMatch || !Object.hasOwn(TYPES, a.matchType) || !q.own && (a.matchType === 'airoyale' || q.map && map.data.slug !== q.map)) return null
    const inc: any[] = Array.isArray(m.included) ? m.included : [], url = inc.find(x => x?.type === 'asset' && x.attributes?.name === 'telemetry')?.attributes?.URL
    if (typeof url !== 'string' || !(local ? url.startsWith(local + '/') : /^https:\/\/telemetry-cdn\.pubg\.com\//.test(url))) throw new Error('Registro da partida em endereço desconhecido')
    const r = await net.fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(WAIT * 3)]), credentials: 'omit', cache: 'no-store', headers: { 'User-Agent': 'PUBG-Atlas' } })
    if (!r.ok) throw new Error(`Registro da partida respondeu ${r.status}`)
    const size = Number(r.headers.get('content-length')) || 0; if (size > MAX) throw new Error('Registro grande demais')
    const data = await r.arrayBuffer(); this.set({ bytes: this.s.bytes + (size || data.byteLength) })
    const t = await read(data, map.data.extentCm, account), s = account && inc.find(x => x?.type === 'participant' && x.attributes?.stats?.playerId === account)?.attributes.stats
    return { id, map: map.data.slug, at: a.createdAt, type: a.matchType, mode: String(a.gameMode ?? ''), origin: account ? 'minha' : 'amostra', a: t.a, b: t.b, landings: t.landings,
      me: t.me && { ...t.me, place: s?.winPlace ?? null, kills: s?.kills ?? 0, damage: Math.round(s?.damageDealt ?? 0), survived: Math.round(s?.timeSurvived ?? 0) } }
  }
}
const idsOf = (x: unknown): string[] => (Array.isArray(x) ? x : []).map(i => i?.id).filter(i => typeof i === 'string' && /^[\w-]{8,60}$/.test(i))
const shuffle = <T,>(l: T[]) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }
const pause = (ms: number, signal: AbortSignal) => new Promise<void>((ok, no) => { const t = setTimeout(ok, ms); signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason) }, { once: true }) })
function talk(w: Worker) {
  let n = 0; const wait = new Map<number, [(r: Read) => void, (e: Error) => void]>(), all = (e: Error) => { for (const [, no] of wait.values()) no(e); wait.clear() }
  w.on('message', (m: any) => { const p = wait.get(m.n); wait.delete(m.n); m.ok ? p?.[0](m.ok) : p?.[1](new Error(m.error)) })
  w.on('error', all); w.on('exit', () => all(new Error('O leitor de partidas fechou')))
  return (data: ArrayBuffer, extentCm: number, account: string | null) => new Promise<Read>((ok, no) => { wait.set(++n, [ok, no]); w.postMessage({ n, data, extentCm, account }, [data]) })
}
