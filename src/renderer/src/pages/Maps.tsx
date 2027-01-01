import type { Entry, MapData } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { PageHead, Pending } from '../components/ui'
import { MapPlate } from '../components/MapPlate'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { plural } from '../lib/format'

export function Maps() {
  const { list, rotation, user } = useStore()
  const mine = (s: string) => user.marks.filter(m => m.map === s).length + user.routes.filter(r => r.map === s).length
  const maps = list('map') as Entry<MapData>[]
  const big = maps.filter(m => m.data.group === 'rotacao' && m.data.extentCm === 816000), small = maps.filter(m => m.data.group === 'rotacao' && m.data.extentCm < 816000), other = maps.filter(m => m.data.group !== 'rotacao')
  const plates = (l: Entry<MapData>[]) => <div className="placas">{l.map(m => <button key={m.id} onClick={() => go(entryPath(m))}><MapPlate map={m} size="var(--lado)" scale /><b>{m.title}</b><small>{m.subtitle}{rotation?.ranked.includes(m.data.slug) && ', ranqueada'}</small>{mine(m.data.slug) > 0 && <small className="tem">{plural(mine(m.data.slug), 'marca ou rota sua', 'marcas e rotas suas')}</small>}</button>)}</div>
  return <><PageHead title="Mapas">{areaById('mapas')!.purpose}</PageHead>
    {plates(big)}
    <h2 className="sub">Mapas menores</h2>{plates(small)}
    <h2 className="sub">Treino e fora do calendário</h2>{plates(other)}
    <Pending area={areaById('mapas')!} /></>
}
