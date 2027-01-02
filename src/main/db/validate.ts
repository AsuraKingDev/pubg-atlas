import type { Pack } from '../../shared/types'
import { areaById } from '../../shared/areas'

const STATUS = ['oficial', 'testado', 'estimativa', 'comunidade', 'historico', 'nao-verificado']
const TYPES = ['weapon', 'vehicle', 'map', 'lesson', 'update', 'spots', 'attachment', 'throwable', 'guide', 'drill']
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Lista os problemas de um pacote. Conteúdo sem fonte não entra no banco. */
export function validatePack(p: any, knownSources: Set<string>): string[] {
  const err: string[] = []
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.version !== 'number') return ['O arquivo não é um pacote do Atlas (faltam id e version).']
  const pack = p as Pack
  if ([pack.sources, pack.entries].some(x => x !== undefined && !Array.isArray(x))) return ['sources e entries precisam ser listas.']
  const sources = new Set(knownSources)
  for (const s of pack.sources ?? []) {
    if (!s?.id || !s.title || !/^https:\/\//.test(s.url ?? '')) err.push(`Fonte inválida: ${s?.id ?? '(sem id)'}`)
    else sources.add(s.id)
  }
  const ids = new Set<string>()
  for (const e of pack.entries ?? []) {
    const at = e?.id ?? '(sem id)'
    if (!e?.id || !e.title || !TYPES.includes(e.type) || !areaById(e.area)) { err.push(`${at}: id, título, tipo ou área inválidos`); continue }
    if (ids.has(e.id)) err.push(`${at}: id repetido`)
    ids.add(e.id)
    if (!Array.isArray(e.body) || !Array.isArray(e.keywords) || typeof e.data !== 'object' || !e.data) err.push(`${at}: body, keywords ou data inválidos`)
    const v = e.evidence
    if (!v || !STATUS.includes(v.status)) { err.push(`${at}: status de verificação ausente`); continue }
    if (!v.sources?.length) err.push(`${at}: sem fonte`)
    for (const s of v.sources ?? []) if (!sources.has(s.id)) err.push(`${at}: fonte desconhecida "${s.id}"`)
    if (!DATE.test(v.consultedAt)) err.push(`${at}: data de consulta inválida`)
    if (v.reviewed && (!DATE.test(v.reviewed.at) || !v.reviewed.version || !v.reviewed.text)) err.push(`${at}: conferência incompleta`)
    if (v.sourceUpdatedAt && !DATE.test(v.sourceUpdatedAt)) err.push(`${at}: data da ficha inválida`)
  }
  return err
}
