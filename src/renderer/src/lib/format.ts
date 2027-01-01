import type { EvidenceStatus } from '../../../shared/types'
const d = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', o)
const day = d({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const when = d({ weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const moment = d({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const fmtDay = (s: string) => day.format(new Date(s))
export const fmtWhen = (x: Date) => when.format(x)
export const fmtMoment = (s: string) => moment.format(new Date(s))
export const km = (cm: number) => (cm / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const STATUS: Record<EvidenceStatus, string> = {
  oficial: 'Confirmado oficialmente', testado: 'Confirmado por testes', estimativa: 'Estimativa por amostras',
  comunidade: 'Informação da comunidade', historico: 'Histórico', 'nao-verificado': 'Não verificado',
}
/** 725 m, 1,25 km. */
export const dist = (m: number) => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km`
export const REGIONS: Record<string, string> = { SA: 'América do Sul', NA: 'América do Norte', EU: 'Europa', RU: 'Rússia', AS: 'Ásia', SEA: 'Sudeste Asiático', KAKAO: 'Kakao' }
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
