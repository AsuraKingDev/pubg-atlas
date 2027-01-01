import type { CSSProperties } from 'react'
import type { Entry, MapData } from '../../../shared/types'
import { tileUrl } from './MapViewer'

export const FULL_EXTENT = 816000
/** Miniatura do mapa oficial. `scale` desenha em proporção ao maior mapa. */
export function MapPlate({ map, size, scale }: { map: Entry<MapData>; size: number | string; scale?: boolean }) {
  const side = scale ? `calc(${typeof size === 'number' ? size + 'px' : size} * ${map.data.extentCm / FULL_EXTENT})` : size
  return <div className="placa" style={{ width: side, viewTransitionName: `mapa-${map.data.slug}` } as CSSProperties}><img src={`${tileUrl(map.data.slug)}/mini.webp`} alt="" draggable={false} /></div>
}
