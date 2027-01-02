import { useMemo, useState, type ReactNode } from 'react'
import { topSpeed, vehicleStat } from '../../../shared/vehicle'
import type { Entry, VehicleData, WeaponData, WeaponStats } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { FavButton, PageHead, Pending, ReviewMark, Related } from '../components/ui'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'

export interface Col { key: string; name: string; hint?: string; value: (e: Entry) => number | string | null; show?: (e: Entry) => ReactNode; bar?: number }
export function Table({ rows, cols, start }: { rows: Entry[]; cols: Col[]; start: string }) {
  const [sort, setSort] = useState({ key: start, desc: false })
  const sorted = useMemo(() => {
    const c = cols.find(x => x.key === sort.key)!
    return [...rows].sort((a, b) => {
      const x = c.value(a), y = c.value(b)
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1 // sem dado sempre no fim
      return (typeof x === 'string' ? x.localeCompare(y as string, 'pt-BR', { numeric: true }) : x - (y as number)) * (sort.desc ? -1 : 1)
    })
  }, [rows, cols, sort])
  return <div className="tabela"><table><thead><tr>{cols.map(c => <th key={c.key} aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : undefined} className={c.bar ? 'num' : ''}>
    <button title={c.hint} onClick={() => setSort(s => s.key === c.key ? { ...s, desc: !s.desc } : { key: c.key, desc: !!c.bar })}>{c.name}</button></th>)}<th><span className="oculto">Favorito</span></th></tr></thead>
    <tbody>{sorted.map(e => <tr key={e.id} onClick={() => go(entryPath(e))}>{cols.map((c, i) => { const v = c.value(e); return <td key={c.key} className={c.bar ? 'num' : ''}>
      {i === 0 ? <><button className="nome" onClick={x => { x.stopPropagation(); go(entryPath(e)) }}>{e.title}</button><ReviewMark e={e} /></> : v === null ? <span className="sem" title="A fonte não publica este dado">sem dado</span> : c.show ? c.show(e) : v}
      {c.bar && typeof v === 'number' && <i style={{ width: `${v / c.bar * 100}%` }} />}</td> })}<td><FavButton id={e.id} /></td></tr>)}</tbody></table></div>
}
export function Filter({ value, set, options }: { value: string; set: (v: string) => void; options: [string, string][] }) {
  return <div className="filtro" role="group" aria-label="Filtrar">{options.map(([k, n]) => <button key={k} aria-pressed={k === value} onClick={() => set(k)}>{n}</button>)}</div>
}
export const STATS: [keyof WeaponStats, string, string][] = [['damage', 'Dano', 'Dano por projétil'], ['dps', 'DPS', 'Dano por segundo'], ['rateOfFire', 'Cadência', 'Ritmo de disparo'], ['velocity', 'Projétil', 'Velocidade do projétil'], ['stability', 'Estabilidade', 'Quanto maior, menos a mira se mexe'], ['range', 'Alcance', 'Alcance efetivo']]
let lastClass = 'ar', lastMap = 'todos'

export function Weapons() {
  const all = useStore().list('weapon') as Entry<WeaponData>[]
  const [cls, setCls] = useState(lastClass)
  const classes = [...new Map(all.map(w => [w.data.cls, w.data.clsShort]))]
  const rows = useMemo(() => cls === 'todas' ? all : all.filter(w => w.data.cls === cls), [all, cls])
  const hasStats = rows.some(r => r.data.stats)
  const cols = useMemo<Col[]>(() => [{ key: 'nome', name: 'Arma', value: e => e.title }, ...(cls === 'todas' ? [{ key: 'cls', name: 'Tipo', value: (e: Entry) => e.data.clsShort }] : []), ...(rows.some(r => r.data.ammo) ? [{ key: 'ammo', name: 'Munição', value: (e: Entry) => e.data.ammo }] : []),
    ...(hasStats ? STATS.map(([k, name, hint]) => ({ key: k, name, hint, bar: 100, value: (e: Entry) => e.data.stats?.[k] ?? null })) : [])], [cls, rows, hasStats])
  return <><PageHead title="Armas">{areaById('armas')!.purpose}</PageHead>
    <Filter value={cls} set={v => { lastClass = v; setCls(v) }} options={[['todas', 'Todas'], ...classes]} />
    <p className="legenda">{hasStats ? 'Índices de 0 a 100 publicados pela KRAFTON. Servem para comparar armas, não são unidades reais.' : 'O site oficial lista estes itens sem publicar números.'}</p>
    <Table key={cls} rows={rows} cols={cols} start="nome" /><Pending area={areaById('armas')!} /></>
}
export function Vehicles() {
  const { list } = useStore()
  const all = list('vehicle') as Entry<VehicleData>[]
  const maps = list('map').filter(m => m.data.group === 'rotacao')
  const [map, setMap] = useState(lastMap)
  const rows = useMemo(() => map === 'todos' ? all : all.filter(v => v.data.allMaps || v.data.maps.includes(map)), [all, map])
  const cols = useMemo<Col[]>(() => {
    const sp = (d: VehicleData) => d[topSpeed(d)] ?? 0
    return [{ key: 'nome', name: 'Veículo', value: e => e.title }, { key: 'env', name: 'Anda em', value: e => e.data.env },
      { key: 'speed', name: 'Velocidade máxima', bar: 180, value: e => sp(e.data), show: e => vehicleStat(e.data, topSpeed(e.data)) ?? '' },
      { key: 'health', name: 'Resistência', bar: 2875, value: e => e.data.health, show: e => vehicleStat(e.data, 'health') ?? '' },
      { key: 'seats', name: 'Lugares', bar: 6, value: e => e.data.seats }]
  }, [])
  return <><PageHead title="Veículos">{areaById('veiculos')!.purpose}</PageHead>
    <Filter value={map} set={v => { lastMap = v; setMap(v) }} options={[['todos', 'Todos os mapas'], ...maps.map(m => [m.data.slug, m.title] as [string, string])]} />
    <p className="legenda">Números refeitos com as notas oficiais até a 44.2. “Cerca de” é conta do Atlas; “mais de” quer dizer que a nota aumentou sem publicar o valor.</p>
    <Table rows={rows} cols={cols} start="nome" /><Related title="Onde procurar no mapa" ids={['erangel', 'miramar', 'taego', 'rondo', 'vikendi', 'deston'].map(m => 'carros/' + m)} /><Pending area={areaById('veiculos')!} /></>
}
