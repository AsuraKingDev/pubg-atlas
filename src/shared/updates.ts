import type { Entry, UpdateData } from './types'

/** Uma nota oficial encontrada na internet. */
export interface Note { version: string; title: string; url: string; at: string | null }
export interface Missing extends Note {
  /** Fichas da base cujo nome aparece na nota. Null quando a nota não pôde ser lida. */
  mentions: string[] | null
}
export type Origin = 'site' | 'steam'
export interface CheckResult {
  at: string
  origins: Record<Origin, 'ok' | string>
  latest: Note | null
  /** Notas que a base não tem: mais novas que a última ou no meio das que ela já cobre. */
  missing: Missing[]
}
export const SITE_LIST = 'https://pubg.com/en/news?category=patch_notes'
export const STEAM_LIST = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=578080&count=100&maxlength=1&feeds=steam_community_announcements&format=json'
export const STEAM_PAGE = 'https://store.steampowered.com/news/app/578080'
export const sitePage = (id: string) => `https://pubg.com/en/news/${id}`
const HOSTS = ['pubg.com', 'www.pubg.com', 'store.steampowered.com']
export const isOfficial = (url: unknown): url is string => { try { const u = new URL(String(url)); return u.protocol === 'https:' && HOSTS.includes(u.hostname) } catch { return false } }

const TITLE = /^\s*Patch Notes\s*[-–:]\s*Update\s+(\d{1,3}\.\d{1,2})\b/i
export const compareVersions = (a: string, b: string) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); return x[0] - y[0] || x[1] - y[1] }
const newestFirst = (l: Note[]) => [...new Map(l.map(n => [n.version, n])).values()].sort((a, b) => compareVersions(b.version, a.version))

export function readSteam(body: string): Note[] {
  const items = JSON.parse(body)?.appnews?.newsitems
  if (!Array.isArray(items)) throw new Error('A resposta da Steam mudou de formato')
  return newestFirst(items.flatMap((x: any) => { const v = TITLE.exec(String(x?.title ?? '')); return v && Number.isFinite(x.date) ? [{ version: v[1], title: `Patch Notes - Update ${v[1]}`, url: STEAM_PAGE, at: new Date(x.date * 1000).toISOString() }] : [] }))
}
/** A lista vem embutida na página, em `postId:123,...,title:"Patch Notes - Update 44.2"`. */
export function readSite(html: string): Note[] {
  const out: Note[] = []
  for (const part of html.split(/(?=postId:\d+,)/).slice(1)) {
    const id = /^postId:(\d+)/.exec(part)!, t = /title:"((?:[^"\\]|\\.)*)"/.exec(part), v = t && TITLE.exec(t[1]); if (!v) continue
    const d = /displayStartTime:"(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)"/.exec(part.slice(0, t!.index))
    out.push({ version: v[1], title: `Patch Notes - Update ${v[1]}`, url: sitePage(id[1]), at: d ? `${d[1]}T${d[2]}.000Z` : null })
  }
  if (!out.length) throw new Error('A página do site oficial mudou de formato')
  return newestFirst(out)
}
/** O site dá o link certo; a Steam entra quando ele não tem a versão. */
export const joinNotes = (site: Note[], steam: Note[]) => newestFirst([...steam, ...site].map(n => ({ ...n, at: n.at ?? steam.find(s => s.version === n.version)?.at ?? null })))
export function missingFrom(found: Note[], known: string[]): Note[] {
  if (!known.length) return found
  const first = [...known].sort(compareVersions)[0]
  return found.filter(n => !known.includes(n.version) && compareVersions(n.version, first) > 0)
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', rsquo: '’', '#39': "'" }
/** Linhas da nota que falam do jogo: ficam de fora menus, loja, aparências e correções visuais. */
export function noteLines(html: string): string[] {
  const end = html.indexOf('window.__NUXT__'), text = (end > 0 ? html.slice(0, end) : html).replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|li|h\d|tr|div|nav|header|button|a|section)>|<br[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&(#?\w+);/g, (m, k) => ENTITIES[k] ?? m)
  const lines = text.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const from = lines.findIndex(l => /^GO BACK TO LIST$/i.test(l)), to = lines.findIndex((l, i) => i > from && /^Bug Fixes$/i.test(l))
  return lines.slice(from + 1, to > 0 ? to : lines.findIndex((l, i) => i > from && /^PRIVACY POLICY$/i.test(l)) + 1 || undefined).filter(l => !/\b(skins?|set|bundle|pack|chest|parcel|contender|collab\w*|emote|charm|survivor pass|G-Coin|BP|token)\b/i.test(l))
}
const NAMED = ['weapon', 'attachment', 'throwable', 'vehicle', 'map']
export function mentionsIn(lines: string[], entries: Pick<Entry, 'id' | 'type' | 'title'>[]): string[] {
  const text = `\n${lines.join('\n')}\n`
  return entries.filter(e => NAMED.includes(e.type) && new RegExp(`(?<![\\w-])${e.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?(?![\\w-])`).test(text)).map(e => e.id)
}
/** Notas ainda não cadastradas, por ficha. A base pode ter recebido a nota depois da verificação. */
export function unreadBy(check: CheckResult | null, updates: Entry<UpdateData>[]) {
  const known = new Set(updates.map(u => u.data.version)), out = new Map<string, string[]>()
  for (const m of pendingOf(check, updates)) if (!known.has(m.version)) for (const id of m.mentions ?? []) out.set(id, [...(out.get(id) ?? []), m.version])
  return out
}
export const pendingOf = (check: CheckResult | null, updates: Entry<UpdateData>[]) => (check?.missing ?? []).filter(m => !updates.some(u => u.data.version === m.version))
