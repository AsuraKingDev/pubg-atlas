import type { VehicleData, VehicleStat } from './types'

const PREFIX = { conta: 'cerca de ', mais: 'mais de ', oficial: '', incerto: '' }

/** Número do veículo com o grau de certeza dito em palavras; null quando a fonte não informa. */
export function vehicleStat(d: VehicleData, k: VehicleStat): string | null {
  const v = d[k], q = d.now?.[k]?.q
  if (v === null) return null
  return `${q ? PREFIX[q] : ''}${v.toLocaleString('pt-BR')}${k === 'health' ? '' : ' km/h'}${q === 'incerto' ? ' (antigo)' : ''}`
}
/** Chave da maior velocidade do veículo, no meio em que ele é mais rápido. */
export function topSpeed(d: VehicleData): VehicleStat {
  return (['speedLand', 'speedWater', 'speedAir'] as const).reduce((a, b) => (d[b] ?? 0) > (d[a] ?? 0) ? b : a)
}
