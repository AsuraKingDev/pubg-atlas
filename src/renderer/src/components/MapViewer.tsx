import { useEffect, useRef, useState, type ReactNode } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Grid3x3, Maximize, Minus, Plus, RotateCcw } from 'lucide-react'
import type { Entry, MapData, MapMark, MapRoute, SpotsData } from '../../../shared/types'
import { MARK_KINDS, ROUTE_KINDS } from '../../../shared/plan'

const TILE = 1024, NATIVE = 3 // 8192 px no nível 3
/** Uma unidade do mapa vale um pixel do nível 0; Y cresce para baixo, como na API oficial. */
const CRS = L.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1, 0, 1, 0) })
export const tileUrl = (slug: string) => `atlas://mapas/${slug}`

export interface Mark { id: string; x: number; y: number; kind: SpotsData['kind'] | 'alvo' | 'sair' | 'aviao' | 'momento-atual' | 'momento-boa' | 'momento-ruim' | 'momento-duvida'; label: string; title: string; sideM?: number; level?: 2 | 3 }
type P = { x: number; y: number }
/** Rotas de partidas reais. `w` é a grossura da linha. */
export interface Track { id: string; a: P; b: P; w: number; both: boolean; dim: boolean; title: string }
interface Props {
  map: Entry<MapData>; focus: { x: number; y: number; n: number } | null
  marks?: Mark[]; line?: [P, P] | null; link?: [P, P] | null; ring?: (P & { radiusM: [number, number] }) | null
  /** Círculos da zona, com raio em metros. `fit` enquadra um deles quando `n` muda. */
  circles?: (P & { r: number; kind: 'azul' | 'branca' })[]; fit?: (P & { r: number; n: number }) | null
  tracks?: Track[]; onTrack?: (id: string) => void
  onPick?: (p: P) => void; onMark?: (m: Mark) => void; children?: ReactNode
  /** Marcas e rotas do jogador. `busy`: uma ferramenta está ligada e as rotas não capturam o clique. */
  own?: { marks: MapMark[]; routes: MapRoute[]; sel: string | null; busy: boolean }
  onOwnMark?: (id: string) => void; onOwnRoute?: (id: string) => void; onMove?: (m: MapMark, p: P) => void; panel?: ReactNode
}
export function MapViewer({ map, focus, marks, line, link, ring, circles, fit: frame, tracks, onTrack, onPick, onMark, children, own, onOwnMark, onOwnRoute, onMove, panel }: Props) {
  const box = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null)
  const m = useRef<L.Map>(null), grid = useRef<L.LayerGroup>(null), mark = useRef<L.CircleMarker>(null)
  const [showGrid, setGrid] = useState(false), [pos, setPos] = useState<string | null>(null), [failed, setFailed] = useState(false)
  const extra = useRef<L.LayerGroup>(null), mineLayer = useRef<L.LayerGroup>(null), trackLayer = useRef<L.LayerGroup>(null), cb = useRef({ onPick, onMark, onOwnMark, onOwnRoute, onMove, onTrack }); cb.current = { onPick, onMark, onOwnMark, onOwnRoute, onMove, onTrack }
  const kms = map.data.extentCm / 100000
  const calm = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches

  const fit = (animate: boolean) => {
    const k = m.current; if (!k) return
    const all = L.latLngBounds([0, 0], [TILE, TILE])
    k.setMinZoom(-5)
    const min = k.getBoundsZoom(all)
    k.setMinZoom(min)
    k.setView([TILE / 2, TILE / 2], min, { animate })
  }
  useEffect(() => {
    const k = m.current = L.map(box.current!, { crs: CRS, zoomControl: false, attributionControl: false, maxZoom: NATIVE + 1, zoomSnap: 0, zoomDelta: .75, wheelPxPerZoomLevel: 110, maxBoundsViscosity: .9, fadeAnimation: !calm(), zoomAnimation: !calm(), inertia: !calm() })
    k.setMaxBounds([[-TILE * .15, -TILE * .15], [TILE * 1.15, TILE * 1.15]])
    k.createPane('base').style.zIndex = '100' // abaixo dos blocos nítidos (200)
    // A imagem inteira fica por baixo: ao aproximar nunca aparece buraco enquanto os detalhes carregam.
    L.imageOverlay(`${tileUrl(map.data.slug)}/0/0_0.webp`, [[0, 0], [TILE, TILE]], { pane: 'base' }).on('error', () => setFailed(true)).addTo(k)
    L.tileLayer(`${tileUrl(map.data.slug)}/{z}/{x}_{y}.webp`, { tileSize: TILE, minZoom: -5, minNativeZoom: 1, maxNativeZoom: NATIVE, maxZoom: NATIVE + 1, bounds: [[0, 0], [TILE, TILE]], noWrap: true, keepBuffer: 1 }).addTo(k)
    fit(false)
    k.on('mousemove', e => { const { lat: y, lng: x } = e.latlng; setPos(x < 0 || y < 0 || x > TILE || y > TILE ? null : `${(x / TILE * kms).toFixed(2)} km leste, ${(y / TILE * kms).toFixed(2)} km sul`.replaceAll('.', ',')) })
    k.on('click', e => { const { lat: y, lng: x } = e.latlng; if (x >= 0 && y >= 0 && x <= TILE && y <= TILE) cb.current.onPick?.({ x: x / TILE, y: y / TILE }) })
    k.on('mouseout', () => setPos(null))
    // O Leaflet foca o mapa no primeiro clique e isso rolava a página antes de o clique cair.
    box.current!.addEventListener('mousedown', () => box.current?.focus({ preventScroll: true }), true)
    // Teclado: as setas movem o mapa e Enter marca o centro.
    box.current!.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target !== box.current || !cb.current.onPick) return; const { lat: y, lng: x } = k.getCenter(); if (x >= 0 && y >= 0 && x <= TILE && y <= TILE) cb.current.onPick({ x: x / TILE, y: y / TILE }) })
    let last = ''
    const ro = new ResizeObserver(() => {
      const size = `${box.current!.clientWidth}x${box.current!.clientHeight}`; if (size === last) return
      const wasFit = !last || k.getZoom() <= k.getMinZoom() + .01; last = size
      k.invalidateSize({ animate: false }); if (wasFit) fit(false)
    })
    ro.observe(box.current!)
    return () => { ro.disconnect(); k.remove(); m.current = null; mark.current = null; grid.current = null; extra.current = null; mineLayer.current = null; trackLayer.current = null }
  }, [map.id])
  useEffect(() => {
    const k = m.current; if (!k) return
    if (!grid.current) {
      const g = grid.current = L.layerGroup(), st = { color: '#fffdf4', weight: 1, opacity: .38, interactive: false }
      for (let i = 1; i < kms; i++) { const p = i / kms * TILE; g.addLayer(L.polyline([[0, p], [TILE, p]], st)).addLayer(L.polyline([[p, 0], [p, TILE]], st)) }
    }
    showGrid ? grid.current.addTo(k) : grid.current.remove()
  }, [showGrid, map.id, kms])
  useEffect(() => {
    const k = m.current; if (!k) return
    const g = L.layerGroup(), at = (p: P): L.LatLngTuple => [p.y * TILE, p.x * TILE], px = (metros: number) => metros / (kms * 1000) * TILE
    const css = getComputedStyle(document.documentElement), cor = (v: string) => css.getPropertyValue(v).trim()
    for (const c of circles ?? []) L.circle(at(c), { radius: Math.max(px(c.r), .02), color: cor(c.kind === 'azul' ? '--zona' : '--giz'), weight: c.kind === 'azul' ? 3 : 2.5, fillColor: cor('--giz'), fillOpacity: c.kind === 'branca' ? .08 : 0, interactive: false }).addTo(g)
    if (ring) for (const r of ring.radiusM) L.circle(at(ring), { radius: px(r), color: cor('--giz'), weight: 1.5, dashArray: '5 5', fill: false, interactive: false }).addTo(g)
    if (line) { L.polyline(line.map(at), { color: '#0a171e', weight: 6, opacity: .55, interactive: false }).addTo(g); L.polyline(line.map(at), { color: cor('--giz'), weight: 2.5, dashArray: '10 7', interactive: false }).addTo(g) }
    if (link) L.polyline(link.map(at), { color: cor('--caixa'), weight: 3, interactive: false }).addTo(g)
    for (const x of marks ?? []) {
      if (x.sideM) { const h = px(x.sideM) / 2; L.rectangle([[x.y * TILE - h, x.x * TILE - h], [x.y * TILE + h, x.x * TILE + h]], { color: cor('--zona'), weight: 1.5, fillOpacity: .12, interactive: false }).addTo(g) }
      if (x.level === 3) { L.circleMarker(at(x), { radius: 4, stroke: true, weight: 1.5, color: '#0a171e', fillColor: cor(`--c-${x.kind}`), fillOpacity: 1 }).bindTooltip(x.title).on('click', e => { L.DomEvent.stop(e); cb.current.onMark?.(x) }).addTo(g); continue }
      const el = document.createElement('span'); el.textContent = x.label
      const fixed = x.kind === 'alvo' || x.kind === 'sair' || x.kind === 'aviao'
      L.marker(at(x), { icon: L.divIcon({ className: 'marca-mapa m-' + x.kind + (x.level === 2 ? ' possivel' : ''), html: el, iconSize: [26, 26] }), title: x.title, alt: x.title, interactive: !fixed, keyboard: !fixed, zIndexOffset: fixed ? 500 : 0 })
        .on('click', e => { L.DomEvent.stop(e); cb.current.onMark?.(x) }).addTo(g)
    }
    // Avião: seta no fim da rota mostra o sentido do voo.
    if (line) { const [s, e] = line, a = Math.atan2(e.y - s.y, e.x - s.x) * 180 / Math.PI; for (const f of [.12, .5, .88]) L.marker(at({ x: s.x + (e.x - s.x) * f, y: s.y + (e.y - s.y) * f }), { interactive: false, icon: L.divIcon({ className: 'seta-rota', html: `<i style="transform:rotate(${a}deg)"></i>`, iconSize: [18, 18] }) }).addTo(g) }
    extra.current?.remove(); extra.current = g.addTo(k)
  }, [marks, line?.[0].x, line?.[0].y, line?.[1].x, line?.[1].y, link?.[0].x, link?.[0].y, link?.[1].x, link?.[1].y, ring?.x, ring?.y, circles, map.id, kms])
  useEffect(() => {
    const k = m.current; if (!k) return
    const g = L.layerGroup(), at = (p: P): L.LatLngTuple => [p.y * TILE, p.x * TILE], css = getComputedStyle(document.documentElement), cor = (v: string) => css.getPropertyValue(v).trim()
    for (const r of own?.routes ?? []) {
      const on = r.id === own!.sel, p = r.points.map(at), color = cor(on ? '--caixa' : '--giz'), free = !own!.busy
      const casing = L.polyline(p, { color: '#0a171e', weight: 9, opacity: .6, interactive: free }).on('click', e => { L.DomEvent.stop(e); cb.current.onOwnRoute?.(r.id) }).addTo(g)
      if (free && r.name) casing.bindTooltip(r.name, { sticky: true })
      L.polyline(p, { color, weight: 4, dashArray: ROUTE_KINDS[r.kind].dash, interactive: false }).addTo(g)
      p.forEach((q, i) => { if (on || i === 0 || i === p.length - 1) L.circleMarker(q, { radius: i === 0 ? 6 : 4, color: '#0a171e', weight: 2, fillColor: color, fillOpacity: 1, interactive: false }).addTo(g) })
    }
    for (const x of own?.marks ?? []) {
      const on = x.id === own!.sel, name = x.name || MARK_KINDS[x.kind].name, el = document.createElement('div')
      el.innerHTML = `<svg class="traco" viewBox="0 0 24 24" width="17" height="17"><path d="${MARK_KINDS[x.kind].d}"/></svg>`
      if (x.name) { const b = document.createElement('b'); b.textContent = x.name; el.append(b) }
      L.marker(at(x), { icon: L.divIcon({ className: 'minha-marca' + (on ? ' escolhida' : ''), html: el, iconSize: [28, 28], iconAnchor: [14, 33] }), title: x.note ? `${name}. ${x.note}` : name, alt: name, draggable: on, autoPan: true, zIndexOffset: on ? 900 : 600 })
        .on('click', e => { L.DomEvent.stop(e); cb.current.onOwnMark?.(x.id) })
        .on('dragend', e => { const { lat, lng } = (e.target as L.Marker).getLatLng(), c = (n: number) => Math.min(1, Math.max(0, n / TILE)); cb.current.onMove?.(x, { x: c(lng), y: c(lat) }) }).addTo(g)
    }
    mineLayer.current?.remove(); mineLayer.current = g.addTo(k)
  }, [own?.marks, own?.routes, own?.sel, own?.busy, map.id])
  useEffect(() => {
    const k = m.current; if (!k) return
    const g = L.layerGroup(), at = (p: P): L.LatLngTuple => [p.y * TILE, p.x * TILE], css = getComputedStyle(document.documentElement), cor = (v: string) => css.getPropertyValue(v).trim()
    // A mais repetida é desenhada por último e fica por cima.
    for (const t of [...tracks ?? []].reverse()) {
      const dx = t.b.x - t.a.x, dy = t.b.y - t.a.y, color = cor('--caixa'), a = Math.atan2(dy, dx) * 180 / Math.PI
      L.polyline([t.a, t.b].map(at), { color: '#0a171e', weight: t.w + 2.5, opacity: t.dim ? .2 : .55, interactive: false }).addTo(g)
      L.polyline([t.a, t.b].map(at), { color, weight: t.w, opacity: t.dim ? .35 : 1, interactive: false }).addTo(g)
      // A linha é fina; uma faixa invisível em volta deixa fácil acertar o clique.
      L.polyline([t.a, t.b].map(at), { weight: 14, opacity: 0 }).bindTooltip(t.title, { sticky: true }).on('click', e => { L.DomEvent.stop(e); cb.current.onTrack?.(t.id) }).addTo(g)
      for (const [f, turn] of t.both ? [[.16, 0], [.84, 180]] : [[.16, 0], [.84, 0]]) L.marker(at({ x: t.a.x + dx * f, y: t.a.y + dy * f }), { interactive: false, opacity: t.dim ? .35 : 1, icon: L.divIcon({ className: 'seta-rota', html: `<i style="transform:rotate(${a + turn}deg)"></i>`, iconSize: [18, 18] }) }).addTo(g)
    }
    trackLayer.current?.remove(); trackLayer.current = g.addTo(k)
  }, [tracks, map.id])
  useEffect(() => {
    const k = m.current; if (!k || !focus) return
    const at: L.LatLngTuple = [focus.y * TILE, focus.x * TILE]
    mark.current?.remove()
    mark.current = L.circleMarker(at, { radius: 34, color: '#f2b33d', weight: 3, fill: false, interactive: false }).addTo(k)
    calm() ? k.setView(at, 1.7) : k.flyTo(at, 1.7, { duration: .9 })
    if (box.current!.getBoundingClientRect().top < 0) wrap.current!.scrollIntoView({ block: 'start', behavior: calm() ? 'instant' : 'smooth' })
  }, [focus])
  useEffect(() => {
    const k = m.current; if (!k || !frame) return
    const h = Math.max(frame.r, 60) / (kms * 1000) * TILE * 1.15, b = L.latLngBounds([frame.y * TILE - h, frame.x * TILE - h], [frame.y * TILE + h, frame.x * TILE + h])
    calm() ? k.fitBounds(b) : k.flyToBounds(b, { duration: .8 })
  }, [frame?.n])
  const full = () => document.fullscreenElement ? document.exitFullscreen() : wrap.current!.requestFullscreen()
  return <div className={'visor' + (onPick ? ' marcavel' : '')} ref={wrap} style={{ viewTransitionName: `mapa-${map.data.slug}` }}>
    <div ref={box} className="visor-mapa" aria-label={`Mapa de ${map.title}. Use as setas para mover e + ou - para aproximar.`} />
    <div className="visor-botoes">
      <button title="Aproximar" onClick={() => m.current?.zoomIn()}><Plus size={19} /></button>
      <button title="Afastar" onClick={() => m.current?.zoomOut()}><Minus size={19} /></button>
      <button title="Ver o mapa inteiro" onClick={() => { mark.current?.remove(); fit(!calm()) }}><RotateCcw size={18} /></button>
      <button title="Grade de 1 km" aria-pressed={showGrid} onClick={() => setGrid(g => !g)}><Grid3x3 size={18} /></button>
      <button title="Tela cheia" onClick={full}><Maximize size={18} /></button>
    </div>
    {children && <div className="visor-recado" aria-live="polite">{children}</div>}
    {onPick && <i className="visor-centro" aria-hidden />}
    {panel && <div className="visor-painel">{panel}</div>}
    {pos && <div className="visor-pos">{pos}</div>}
    {failed && <div className="visor-erro">A imagem deste mapa não foi encontrada. Reinstale o aplicativo.</div>}
  </div>
}
