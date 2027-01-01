import type { Entry, WeaponData } from './types'

export type KitStyle = 'equilibrado' | 'combate' | 'sobreviver'
export type KitCat = 'municao' | 'cura' | 'energia' | 'granada' | 'extra'
export interface KitItem { id: string; name: string; pt: string; cat: KitCat; w: number; step?: number; plan: Record<KitStyle, [min: number, target: number]>; team?: number; why: string }
export interface KitExtra { id: string; name: string; pt: string; w: number }
/** Vem do pacote de conteúdo: pesos, espaço e faixas mudam sem mexer em código. */
export interface KitData {
  base: number; vest: number; packs: number[]
  ammo: Record<string, { w: number; step: number }>
  /** Balas por tipo de arma: pouco, meio e bastante. `guide`: a faixa veio de um guia; sem ele, é estimativa do Atlas. */
  rounds: Record<string, { n: [number, number, number]; guide?: boolean }>
  items: KitItem[]; extras: KitExtra[]
}
export interface KitChoice { w1: string; w2: string; pack: number; vest: boolean; team: boolean; style: KitStyle; reserve: number; extras: Record<string, number> }
export const DEFAULT_CHOICE: KitChoice = { w1: 'cal/5.56mm', w2: '', pack: 2, vest: true, team: true, style: 'equilibrado', reserve: 20, extras: {} }
export const STYLES: Record<KitStyle, string> = { equilibrado: 'Equilibrado', combate: 'Mais briga', sobreviver: 'Mais sobrevivência' }

export interface KitGun { id: string; name: string; cls: string; clsName: string; ammo: string }
const CARRY = ['ar', 'dmr', 'sr', 'smg', 'lmg', 'sg', 'pistol', 'special']
/** Armas que gastam bala da mochila, mais as duas opções de quem só sabe o calibre. */
export function kitGuns(weapons: Entry<WeaponData>[], ammo: string[]): KitGun[] {
  const known = [...ammo, '5.7mm', '.50 Caliber']
  return [{ id: 'cal/5.56mm', name: 'Qualquer fuzil 5.56', cls: 'ar', clsName: 'Só o calibre', ammo: '5.56mm' }, { id: 'cal/7.62mm', name: 'Qualquer fuzil 7.62', cls: 'ar', clsName: 'Só o calibre', ammo: '7.62mm' },
    ...weapons.filter(w => CARRY.includes(w.data.cls) && w.data.ammo && known.includes(w.data.ammo)).map(w => ({ id: w.id, name: w.title, cls: w.data.cls, clsName: w.data.clsName, ammo: w.data.ammo! }))]
}

export interface KitRow { id: string; name: string; pt: string; cat: KitCat; w: number; step: number; qty: number; why: string; guide?: boolean; low?: boolean }
export interface KitPlan { rows: KitRow[]; capacity: number; reserve: number; used: number; free: number; notes: string[]; drop: { name: string; qty: number }[] }
const round1 = (n: number) => Math.round(n * 10) / 10
export const kitWeight = (rows: { w: number; qty: number }[]) => round1(rows.reduce((s, r) => s + r.w * r.qty, 0))
export const kitCapacity = (d: KitData, c: Pick<KitChoice, 'pack' | 'vest'>) => d.base + (c.vest ? d.vest : 0) + d.packs[c.pack]

type Want = Omit<KitRow, 'qty'> & { min: number; target: number }
function ammoWants(d: KitData, guns: KitGun[], c: KitChoice, notes: string[]): Want[] {
  const level = c.style === 'sobreviver' ? 0 : c.style === 'equilibrado' ? 1 : 2, auto = ['ar', 'smg', 'lmg']
  const need = guns.map(g => ({ g, n: d.rounds[g.cls].n[level], low: d.rounds[g.cls].n[0], guide: !!d.rounds[g.cls].guide })).sort((a, b) => b.n - a.n)
  // Duas automáticas: a segunda leva metade. Ninguém gasta as duas por igual.
  if (need.length === 2 && need.every(x => auto.includes(x.g.cls))) { need[1].n /= 2; need[1].low /= 2 }
  const by = new Map<string, Want & { floor: number }>()
  for (const { g, n, low, guide } of need) {
    const a = d.ammo[g.ammo]
    if (!a) { notes.push(`${g.name}: a munição ${g.ammo} não tem peso confirmado e ficou fora da conta. Leve o que vier com a arma.`); continue }
    const up = (x: number) => Math.ceil(x / a.step) * a.step, old = by.get(g.ammo)
    if (old) { old.target += up(n); old.min += up(low * .75); old.floor += low; old.guide = old.guide && guide; old.why = `Serve para ${need.map(x => x.g.name.replace(/^Q/, 'q')).join(' e ')}.` }
    else by.set(g.ammo, { id: 'ammo/' + g.ammo, name: g.ammo, pt: g.ammo === 'Bolt' ? 'virotes' : g.ammo.startsWith('12') ? 'cartuchos' : 'balas', cat: 'municao', w: a.w, step: a.step, min: up(low * .75), target: up(n), floor: low, guide, why: `Para ${g.name.replace(/^Q/, 'q')}.` })
  }
  if (need.length === 2 && need[0].g.ammo === need[1].g.ammo && need.every(x => auto.includes(x.g.cls))) notes.push('As duas armas gastam a mesma munição. Uma DMR, sniper ou escopeta cobriria mais situações.')
  return [...by.values()]
}

/** Primeiro o mínimo de tudo, por ordem de importância. O espaço que sobra vai para quem está mais longe da meta. */
export function recommendKit(d: KitData, guns: KitGun[], c: KitChoice): KitPlan {
  const notes: string[] = [], capacity = kitCapacity(d, c)
  const extras: KitRow[] = d.extras.filter(x => c.extras[x.id] > 0).map(x => ({ ...x, cat: 'extra', step: 1, qty: c.extras[x.id], why: 'Você pediu para levar.' }))
  const ammo = ammoWants(d, guns, c, notes)
  const items: Want[] = d.items.map(i => { const [min, t] = i.plan[c.style]; return { id: i.id, name: i.name, pt: i.pt, cat: i.cat, w: i.w, step: i.step ?? 1, why: i.why, min, target: t + (c.team ? i.team ?? 0 : 0) } })
  const at = items.findIndex(i => i.id === 'energy') + 1
  const wants = [...ammo.slice(0, 1), ...items.slice(0, at), ...ammo.slice(1), ...items.slice(at)]
  const qty = new Map(wants.map(w => [w.id, 0]))
  let free = capacity - c.reserve - kitWeight(extras)
  const add = (w: Want) => { const cost = w.w * w.step; if (cost > free + 1e-9) return false; qty.set(w.id, qty.get(w.id)! + w.step); free -= cost; return true }
  for (const w of wants) while (qty.get(w.id)! < w.min && add(w));
  for (;;) {
    const open = wants.filter(w => qty.get(w.id)! < w.target && w.w * w.step <= free + 1e-9)
    if (!open.length) break
    const part = (w: Want) => (qty.get(w.id)! - w.min) / (w.target - w.min || 1)
    add(open.reduce((a, b) => part(b) < part(a) - 1e-9 ? b : a))
  }
  const rows: KitRow[] = [...wants.map(({ min: _m, target: _t, ...w }) => ({ ...w, qty: qty.get(w.id)!, low: ammo.some(a => a.id === w.id) && qty.get(w.id)! < (w as Want & { floor: number }).floor })), ...extras]
  if (kitWeight(extras) + c.reserve > capacity) notes.push('O que você pediu para levar não cabe nesta mochila.')
  if (rows.some(r => r.low)) notes.push('Falta espaço: a munição ficou abaixo do recomendado. Procure uma mochila maior antes de brigar.')
  const drop = [...wants].reverse().filter(w => qty.get(w.id)! > w.min).slice(0, 3).map(w => ({ name: w.cat === 'municao' ? `${w.pt} de ${w.name}` : w.name, qty: qty.get(w.id)! - w.min }))
  const used = kitWeight(rows)
  return { rows, capacity, reserve: c.reserve, used, free: round1(capacity - c.reserve - used), notes, drop }
}
export function cleanChoice(k: any): KitChoice | undefined {
  if (!k || typeof k !== 'object') return
  const s = (x: unknown) => typeof x === 'string' && /^[\w./-]{0,40}$/.test(x) ? x : '', D = DEFAULT_CHOICE
  const extras = Object.fromEntries(Object.entries(k.extras ?? {}).filter(([i, n]) => /^[a-z]{1,20}$/.test(i) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= 9)) as Record<string, number>
  return { w1: s(k.w1) || D.w1, w2: s(k.w2), pack: [0, 1, 2, 3].includes(k.pack) ? k.pack : D.pack, vest: k.vest !== false, team: k.team !== false, style: Object.hasOwn(STYLES, k.style) ? k.style : D.style,
    reserve: Number.isFinite(k.reserve) ? Math.min(100, Math.max(0, Math.round(k.reserve))) : D.reserve, extras }
}
