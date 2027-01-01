import type { Block, Entry } from './types'

export interface Skill { id: string; name: string; goal: string; lessons: string[]; guides: string[]; test: string }
export interface Situation { skills: string[]; q: string; options: string[]; answer: number; why: string; from: string }
export interface DrillData {
  skills: string[]; where: 'treino' | 'partida' | 'atlas'; minutes: number; level: number
  unit: string; max: number
  /** Três metas, da primeira à última. null: a meta sai dos seus próprios resultados. */
  goals: [number, number, number] | null
  less: boolean; exam?: boolean; related: string[]
}
export type Drill = Entry<DrillData>
export interface TrainResult { id: string; drill: string; value: number; note: string; at: string; plan: string | null; session: number | null }
export type SessionKind = 'medir' | 'treinar' | 'avaliar'
export interface PlanSession { week: number; kind: SessionKind; items: string[] }
export interface TrainPlan { id: string; at: string; skills: string[]; days: number; minutes: number; sessions: PlanSession[]; skipped: number[]; closed: string | null }
export interface PlanInput { skills: string[]; days: number; minutes: number; level: number }
export const PLAN_LEVELS = ['iniciante', 'intermediario', 'avancado', 'competitivo']
export const MAX_SKILLS = 3, DAYS = [2, 3, 4, 5], MINUTES = [15, 25, 40], WEEKS = 4
export const PROOF = 'treino/prova-de-decisao'
export const GOAL_NAMES = ['Base', 'Firme', 'Avançada']

const avg = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length
/** Resultados de um exercício, do mais antigo ao mais novo. */
export const ofDrill = (all: TrainResult[], id: string) => all.filter(r => r.drill === id).sort((a, b) => a.at.localeCompare(b.at))

/** Uma meta fixa vale quando os dois últimos resultados a alcançam. Um dia bom sozinho não basta. */
export function goalOf(d: DrillData, results: TrainResult[]) {
  const v = results.map(r => r.value), ok = (n: number, g: number) => d.less ? n <= g : n >= g
  if (!d.goals) {
    if (!v.length) return { reached: 0, next: null, name: '' }
    const base = avg(v.slice(-3))
    return { reached: 0, next: Math.min(d.max, Math.max(Math.floor(base) + 1, Math.ceil(base * 1.1 - 1e-9))), name: '10% acima da sua média' }
  }
  const last = v.slice(-2), reached = last.length < 2 ? 0 : d.goals.filter(g => last.every(n => ok(n, g))).length
  return { reached, next: d.goals[reached] ?? null, name: GOAL_NAMES[reached] ?? '' }
}

/** Monta 4 semanas: mede, treina e repete a medição. Mesmas escolhas, mesmo plano. */
export function buildPlan(input: PlanInput, skills: Skill[], byId: Map<string, Entry>, done: Set<string>): PlanSession[] {
  const chosen = input.skills.map(i => skills.find(s => s.id === i)).filter((s): s is Skill => !!s).slice(0, MAX_SKILLS)
  if (!chosen.length) return []
  const mins = (id: string) => (byId.get(id)?.data.minutes as number) ?? 0, has = (id: string) => byId.has(id)
  const total = input.days * WEEKS
  const tests = [...new Set([...chosen.map(s => s.test), PROOF])].filter(has)
  const chunks: string[][] = []
  for (const t of tests) { const c = chunks.find(c => c.reduce((s, i) => s + mins(i), 0) + mins(t) <= input.minutes); if (c) c.push(t); else chunks.push([t]) }
  const lessons: string[] = []
  for (let i = 0; i < 5; i++) for (const s of chosen) { const l = s.lessons[i]; if (l && has(l) && !done.has(l) && !lessons.includes(l)) lessons.push(l) }
  const drills = [...byId.values()].filter((e): e is Drill => e.type === 'drill' && !e.data.exam)
  // Treino de uma habilidade: primeiro o mais fácil. O que está acima do seu nível só entra a partir da terceira semana.
  const pool = chosen.map(s => drills.filter(d => d.data.skills.includes(s.id)).sort((a, b) => a.data.level - b.data.level || a.id.localeCompare(b.id)))
  const used = new Map<string, number>(), out: PlanSession[] = chunks.map((items, i) => ({ week: Math.floor(i / input.days) + 1, kind: 'medir', items }))
  for (let n = chunks.length; n < total - chunks.length; n++) {
    const week = Math.floor(n / input.days) + 1, items: string[] = []; let left = input.minutes
    const add = (id: string) => { items.push(id); left -= mins(id); used.set(id, (used.get(id) ?? 0) + 1) }
    if (lessons.length && mins(lessons[0]) <= left) add(lessons.shift()!)
    const pick = (where: 'treino' | 'partida', k: number) => pool[k % pool.length].filter(d => d.data.where === where && !items.includes(d.id) && d.data.minutes <= left && (d.data.level <= input.level || (week > 2 && d.data.level <= input.level + 1)))
      .sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0) || a.data.level - b.data.level)[0]
    for (let k = n, miss = 0; miss < pool.length && items.length < 6; k++) { const d = pick('treino', k); if (d) { add(d.id); miss = 0 } else miss++ }
    for (let k = n; k < n + pool.length; k++) { const d = pick('partida', k); if (d) { add(d.id); break } }
    if (!items.length) add(PROOF)
    out.push({ week, kind: 'treinar', items })
  }
  chunks.forEach((items, i) => out.push({ week: Math.floor((total - chunks.length + i) / input.days) + 1, kind: 'avaliar', items: [...items] }))
  return out
}

/** Exercício conta com resultado anotado nesta sessão; aula conta quando está concluída. */
export const itemDone = (p: TrainPlan, n: number, id: string, results: TrainResult[], lessons: Set<string>) => id.startsWith('aula/') ? lessons.has(id) : results.some(r => r.plan === p.id && r.session === n && r.drill === id)
/** Exercício feito em partida não segura o plano: a sessão seguinte abre e ele espera em `later`. */
export function planState(p: TrainPlan, results: TrainResult[], lessons: Set<string>, inMatch: (id: string) => boolean) {
  const done = p.sessions.map((s, n) => s.items.every(i => itemDone(p, n, i, results, lessons))), passed = done.map((d, n) => d || p.skipped.includes(n)), left = (n: number) => p.sessions[n].items.filter(i => !itemDone(p, n, i, results, lessons))
  const ready = p.sessions.findIndex((_, n) => !passed[n] && left(n).some(i => !inMatch(i))), next = ready < 0 ? passed.indexOf(false) : ready
  const later = p.sessions.flatMap((_, n) => n < next && !passed[n] ? left(n).map(id => ({ id, session: n })) : [])
  /** Sessão que recebe o próximo resultado deste exercício: a mais antiga que ainda espera por ele. */
  const slot = (id: string) => next < 0 ? null : later.find(l => l.id === id)?.session ?? (left(next).includes(id) ? next : null)
  return { done, next, finished: next < 0, count: done.filter(Boolean).length, later, slot }
}
/** Compara a primeira medição com a avaliação final do mesmo exercício. */
export function report(p: TrainPlan, results: TrainResult[], byId: Map<string, Entry>) {
  const mine = results.filter(r => r.plan === p.id), of = (kind: SessionKind, id: string) => mine.filter(r => r.drill === id && r.session !== null && p.sessions[r.session]?.kind === kind).sort((a, b) => a.at.localeCompare(b.at)).at(-1)?.value ?? null
  return [...new Set(p.sessions.filter(s => s.kind === 'medir').flatMap(s => s.items))].map(id => {
    const d = byId.get(id)?.data as DrillData | undefined, from = of('medir', id), to = of('avaliar', id)
    const change = from === null || to === null ? null : (to - from) * (d?.less ? -1 : 1)
    return { id, from, to, verdict: change === null ? 'falta' as const : change > 0 ? 'subiu' as const : change < 0 ? 'caiu' as const : 'igual' as const }
  })
}

type Quiz = Pick<Situation, 'q' | 'options' | 'answer' | 'why' | 'from'>
/** Dez perguntas dos assuntos pedidos, com as opções embaralhadas. Falta de perguntas é completada com outros assuntos. */
export function buildExam(ids: string[], skills: Skill[], situations: Situation[], byId: Map<string, Entry>, rnd: () => number = Math.random, size = 10): Quiz[] {
  const shuffle = <T,>(a: T[]) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] } return o }
  const quizzes = (ss: Skill[]) => [...new Set(ss.flatMap(s => [...s.lessons, ...s.guides]))].flatMap(id => (byId.get(id)?.body ?? []).filter((b): b is Extract<Block, { t: 'quiz' }> => b.t === 'quiz').map(b => ({ q: b.q, options: b.options, answer: b.answer, why: b.why, from: id })))
  const mine = ids.length ? skills.filter(s => ids.includes(s.id)) : skills
  const first = shuffle<Quiz>([...situations.filter(s => s.skills.some(k => mine.some(m => m.id === k))), ...quizzes(mine)]), rest = shuffle<Quiz>([...situations, ...quizzes(skills)])
  const seen = new Set<string>(), out: Quiz[] = []
  for (const q of [...first, ...rest]) { if (out.length === size) break; if (seen.has(q.q)) continue; seen.add(q.q); const o = shuffle(q.options.map((_, i) => i)); out.push({ q: q.q, why: q.why, from: q.from, options: o.map(i => q.options[i]), answer: o.indexOf(q.answer) }) }
  return out
}

const id = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{4,60}$/.test(x)
const ref = (x: unknown): x is string => typeof x === 'string' && /^(treino|aula)\/[\w-]{1,60}$/.test(x)
const int = (x: unknown, a: number, b: number): x is number => Number.isInteger(x) && (x as number) >= a && (x as number) <= b
const date = (x: unknown): x is string => typeof x === 'string' && !isNaN(Date.parse(x))
export function cleanResult(r: any): TrainResult | null {
  if (!id(r?.id) || !ref(r.drill) || !int(r.value, 0, 9999) || !date(r.at)) return null
  const linked = id(r.plan) && int(r.session, 0, 99)
  return { id: r.id, drill: r.drill, value: r.value, note: typeof r.note === 'string' ? r.note.slice(0, 300) : '', at: r.at, plan: linked ? r.plan : null, session: linked ? r.session : null }
}
export function cleanPlan(p: any): TrainPlan | null {
  if (!id(p?.id) || !date(p.at) || !int(p.days, 1, 7) || !int(p.minutes, 5, 120) || !Array.isArray(p.sessions) || !p.sessions.length || p.sessions.length > 60) return null
  if (!Array.isArray(p.skills) || !p.skills.length || p.skills.length > MAX_SKILLS || !p.skills.every((s: unknown) => typeof s === 'string' && /^[a-z]{2,30}$/.test(s))) return null
  if (!p.sessions.every((s: any) => int(s?.week, 1, 20) && ['medir', 'treinar', 'avaliar'].includes(s.kind) && Array.isArray(s.items) && s.items.length > 0 && s.items.length <= 10 && s.items.every(ref))) return null
  return { id: p.id, at: p.at, skills: [...p.skills], days: p.days, minutes: p.minutes, sessions: p.sessions.map((s: any) => ({ week: s.week, kind: s.kind, items: [...s.items] })),
    skipped: Array.isArray(p.skipped) ? [...new Set<number>(p.skipped.filter((n: unknown) => int(n, 0, p.sessions.length - 1)))] : [], closed: date(p.closed) ? p.closed : null }
}
