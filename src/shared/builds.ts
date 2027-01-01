import type { AttachmentData, Entry, WeaponData } from './types'

export type BuildKind = 'loadout' | 'squad' | 'sample' | 'collection'
export type PartSlot = AttachmentData['slot']
export const PART_SLOTS: PartSlot[] = ['muzzle', 'grip', 'magazine', 'stock', 'sight']
export interface LoadGun { w: string; parts: Partial<Record<PartSlot, string>> }
export interface Loadout { id: string; at: string; name: string; guns: [LoadGun, LoadGun] }
export interface Player { name: string; role: string; w: [string, string] }
export interface Squad { id: string; at: string; name: string; players: Player[] }
export interface Sample { id: string; at: string; item: string; unit: string; where: string; version: string; n: number; k: number }
export const ITEM_KINDS = ['ficha', 'marca', 'rota', 'loadout', 'squad'] as const
export interface Item { t: typeof ITEM_KINDS[number]; id: string }
/** Lista do jogador com itens de qualquer parte do Atlas. Item apagado fica na lista e só não aparece, para o Desfazer trazer de volta. */
export interface Collection { id: string; at: string; name: string; note: string; items: Item[] }
export const MAX_ITEMS = 200
export type Build = Loadout | Squad | Sample | Collection
export const MAX_SAMPLE = 100000

const text = (x: unknown, n: number) => typeof x === 'string' ? x.slice(0, n) : ''
const head = (x: any): { id: string; at: string } | null => typeof x?.id === 'string' && /^[\w-]{4,60}$/.test(x.id) && typeof x.at === 'string' && !isNaN(Date.parse(x.at)) ? { id: x.id, at: x.at } : null
const ref = (x: unknown, type: string) => typeof x === 'string' && new RegExp(`^${type}/[a-z0-9-]{1,40}$`).test(x) ? x : ''
const count = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= MAX_SAMPLE

const gun = (g: any): LoadGun => { const parts: LoadGun['parts'] = {}; for (const s of PART_SLOTS) { const p = ref(g?.parts?.[s], 'acessorio'); if (p) parts[s] = p } const w = ref(g?.w, 'arma'); return { w, parts: w ? parts : {} } }
export function cleanLoadout(x: any): Loadout | null { const h = head(x); return h && Array.isArray(x.guns) ? { ...h, name: text(x.name, 60), guns: [gun(x.guns[0]), gun(x.guns[1])] } : null }
export function cleanSquad(x: any): Squad | null {
  const h = head(x); if (!h || !Array.isArray(x.players) || !x.players.length) return null
  return { ...h, name: text(x.name, 60), players: x.players.slice(0, 4).map((p: any) => ({ name: text(p?.name, 40), role: typeof p?.role === 'string' && /^[a-z]{0,20}$/.test(p.role) ? p.role : '', w: [ref(p?.w?.[0], 'arma'), ref(p?.w?.[1], 'arma')] })) }
}
export function cleanSample(x: any): Sample | null { const h = head(x); return h && count(x.n) && count(x.k) && x.k <= x.n ? { ...h, item: text(x.item, 60), unit: text(x.unit, 40), where: text(x.where, 80), version: text(x.version, 12), n: x.n, k: x.k } : null }
export function cleanCollection(x: any): Collection | null {
  const h = head(x); if (!h || !Array.isArray(x.items)) return null
  const seen = new Set<string>(), items: Item[] = []
  for (const i of x.items) if (ITEM_KINDS.includes(i?.t) && typeof i.id === 'string' && /^[a-z0-9/_-]{1,90}$/i.test(i.id) && !seen.has(i.t + i.id)) { seen.add(i.t + i.id); items.push({ t: i.t, id: i.id }) }
  return { ...h, name: text(x.name, 60), note: text(x.note, 2000), items: items.slice(0, MAX_ITEMS) }
}
export const CLEAN: Record<BuildKind, (x: any) => Build | null> = { loadout: cleanLoadout, squad: cleanSquad, sample: cleanSample, collection: cleanCollection }

const same = (a: Item) => (b: Item) => a.t === b.t && a.id === b.id
export const hasItem = (c: Collection, i: Item) => c.items.some(same(i))
export const toggleItem = (c: Collection, i: Item): Collection => ({ ...c, items: hasItem(c, i) ? c.items.filter(x => !same(i)(x)) : [...c.items, i].slice(0, MAX_ITEMS) })
/** Põe `i` no lugar de `to`. */
export function moveItem(c: Collection, i: Item, to: Item): Collection { const from = c.items.findIndex(same(i)), at = c.items.findIndex(same(to)); if (from < 0 || at < 0) return c; const items = [...c.items]; items.splice(at, 0, items.splice(from, 1)[0]); return { ...c, items } }
export const newCollection = (name: string): Collection => ({ id: `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString(), name, note: '', items: [] })

type Part = Entry<AttachmentData>; type Weapon = Entry<WeaponData>
export const partsFor = (parts: Part[], w: string, slot: PartSlot) => parts.filter(p => p.data.slot === slot && p.data.variants.some(v => v.weapons.includes(w)))
/** Ao trocar de arma, mantém só as peças que encaixam na nova. */
export const swapGun = (g: LoadGun, w: string, parts: Part[]): LoadGun => ({ w, parts: Object.fromEntries(Object.entries(g.parts).filter(([s, p]) => partsFor(parts, w, s as PartSlot).some(x => x.id === p))) })

/** Papel de cada categoria por distância. É organização do Atlas. */
const LONG = ['dmr', 'sr'], CLOSE = ['smg', 'sg'], AUTO = ['ar', 'smg', 'lmg']
export function loadoutNotes([a, b]: (Weapon | undefined)[]): string[] {
  if (!a || !b) return []
  const o: string[] = [], auto = [a, b].every(w => AUTO.includes(w.data.cls))
  if (a.id === b.id) o.push('As duas armas são iguais. A segunda só serve para não recarregar.')
  else if (auto) o.push('Duas automáticas cobrem quase a mesma distância. Uma DMR ou sniper abriria opção de longe.')
  if ([a, b].every(w => LONG.includes(w.data.cls))) o.push('Falta uma arma para perto. Dentro de uma casa, esta dupla sofre.')
  if ([a, b].every(w => CLOSE.includes(w.data.cls))) o.push('Falta uma arma para longe. Em campo aberto, esta dupla não responde.')
  if (a.data.ammo && a.data.ammo === b.data.ammo) o.push(`As duas gastam ${a.data.ammo}. Simplifica a mochila, mas acaba junto.`)
  return o
}
export function squadNotes(s: Squad, weapon: (id: string) => Weapon | undefined, roleName: (id: string) => string): { ok: boolean; text: string }[] {
  const o: { ok: boolean; text: string }[] = [], P = s.players, say = (ok: boolean, text: string) => o.push({ ok, text })
  const who = (i: number) => P[i].name || `Jogador ${i + 1}`, guns = P.map(p => p.w.map(weapon).filter((w): w is Weapon => !!w)), list = (n: string[]) => n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`
  if (P.length > 1) {
    const igl = P.findIndex(p => p.role === 'igl'), sup = P.findIndex(p => p.role === 'support')
    say(igl >= 0, igl >= 0 ? `${who(igl)} decide.` : 'Ninguém decide. Escolha uma voz para a ordem final.')
    if (P.length > 2) say(sup >= 0, sup >= 0 ? `${who(sup)} apoia, com cura e fumaça a mais.` : 'Ninguém apoia. Combinem quem leva mais cura e fumaça.')
    for (const r of new Set(P.map(p => p.role).filter(Boolean))) { const same = P.flatMap((p, i) => p.role === r ? [who(i)] : []); if (same.length > 1) say(false, `${list(same)} têm a mesma função: ${roleName(r)}.`) }
  }
  const bare = P.flatMap((_, i) => guns[i].length ? [] : [who(i)]); if (bare.length) say(false, `Sem arma escolhida: ${list(bare)}.`)
  if (bare.length < P.length) {
    const far = P.flatMap((_, i) => guns[i].some(w => LONG.includes(w.data.cls)) ? [who(i)] : []), near = P.flatMap((_, i) => guns[i].some(w => CLOSE.includes(w.data.cls)) ? [who(i)] : [])
    say(far.length > 0, far.length ? `Longe: ${list(far)}.` : 'Ninguém tem DMR ou sniper para longe.')
    say(near.length > 0, near.length ? `Perto: ${list(near)}.` : 'Ninguém tem SMG ou escopeta para entrar em casa. Um fuzil cobre, com menos folga.')
    const ammo = new Map<string, string[]>(); guns.forEach((g, i) => { for (const a of new Set(g.map(w => w.data.ammo))) if (a) ammo.set(a, [...ammo.get(a) ?? [], who(i)]) })
    for (const [a, n] of ammo) if (n.length > 2) say(false, `${list(n)} gastam ${a}. Dividam o loot desta munição.`)
  }
  return o
}

/** Faixa de Wilson para uma proporção, com 95% de confiança. */
export function wilson(k: number, n: number, z = 1.96): { p: number; lo: number; hi: number } | null {
  if (!n) return null
  const p = k / n, d = 1 + z * z / n, mid = (p + z * z / (2 * n)) / d, half = z / d * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
  return { p, lo: k ? Math.max(0, mid - half) : 0, hi: k === n ? 1 : Math.min(1, mid + half) }
}
/** Chance de achar pelo menos um em `places` lugares independentes. */
export const atLeastOne = (p: number, places: number) => 1 - (1 - p) ** places
/** Lugares a revistar para chegar à chance `goal`. */
export const placesFor = (p: number, goal: number) => p <= 0 ? Infinity : p >= 1 ? 1 : Math.ceil(Math.log(1 - goal) / Math.log(1 - p) - 1e-9)
