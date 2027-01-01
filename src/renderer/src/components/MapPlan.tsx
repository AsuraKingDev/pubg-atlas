import { useEffect, useMemo, useState } from 'react'
import { MapPin, Route as RouteIcon, Ruler, Trash2 } from 'lucide-react'
import type { Entry, MapData, MapMark, MapRoute } from '../../../shared/types'
import type { Pt } from '../../../shared/drop'
import { bearing, CAR_MS, FOOT_MS, MARK_KINDS, MAX_POINTS, meters, routeMeters, ROUTE_KINDS, wind, type MarkKind, type RouteKind } from '../../../shared/plan'
import { inRange, MORTAR_MAX, MORTAR_MIN, mortarSetting } from '../../../shared/mortar'
import { clock } from '../../../shared/zone'
import { Collect } from './Collect'
import { useStore } from '../lib/store'
import { dist } from '../lib/format'

type Mode = 'marcar' | 'rota' | 'medir' | null
const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
export const KindIcon = ({ k, size = 18 }: { k: MarkKind; size?: number }) => <svg className="traco" viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d={MARK_KINDS[k].d} /></svg>
export const markName = (m: MapMark) => m.name || MARK_KINDS[m.kind].name

/** Marcas e rotas do jogador em um mapa, com o interruptor de mostrar. */
export function useMine(slug: string) {
  const { user } = useStore(), [show, setShow] = useState(true)
  const marks = useMemo(() => user.marks.filter(m => m.map === slug), [user.marks, slug]), routes = useMemo(() => user.routes.filter(r => r.map === slug), [user.routes, slug])
  return { marks, routes, show, setShow, total: marks.length + routes.length }
}
/** No mapa o botão fica sempre no lugar, para a barra não mudar de altura na primeira marca. */
export function MineChip({ mine, always }: { mine: ReturnType<typeof useMine>; always?: boolean }) {
  return mine.total || always ? <button disabled={!mine.total} className="chip camada k-minhas" aria-pressed={mine.show && mine.total > 0} onClick={() => mine.setShow(s => !s)}><i aria-hidden />Suas marcas</button> : null
}

/** Estado das três ferramentas do mapa. A rota é gravada a cada ponto: sair da tela não perde nada. */
export function usePlan(map: Entry<MapData>) {
  const { act, toast } = useStore(), slug = map.data.slug, ext = map.data.extentCm, mine = useMine(slug)
  const [mode, setMode] = useState<Mode>(null), [kind, setKind] = useState<MarkKind>('ponto'), [sel, setSel] = useState<string | null>(null)
  const [draft, setDraft] = useState<MapRoute | null>(null), [a, setA] = useState<Pt | null>(null), [b, setB] = useState<Pt | null>(null), [height, setHeight] = useState(0)
  const mark = mine.marks.find(m => m.id === sel) ?? null
  const close = () => { setMode(null); setSel(null); setDraft(null); setA(null); setB(null); setHeight(0) }
  const start = (m: Mode) => { const same = m === mode; close(); if (!same) { setMode(m); mine.setShow(true) } }
  const open = mode || sel || draft
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [!!open])
  const saveMark = (m: MapMark) => act(window.atlas.saveMark(m))
  const saveRoute = (r: MapRoute) => { setDraft(r); act(r.points.length > 1 ? window.atlas.saveRoute(r) : window.atlas.deleteRoute(r.id)) }
  const pick = (p: Pt, name = '') => {
    p = { x: p.x, y: p.y }
    if (mode === 'marcar') { const m: MapMark = { id: newId(), map: slug, kind, ...p, name: name.slice(0, 80), note: '', at: new Date().toISOString() }; saveMark(m); setSel(m.id) }
    else if (mode === 'rota') {
      const r = draft ?? { id: newId(), map: slug, kind: 'pe' as RouteKind, name: '', note: '', points: [], at: new Date().toISOString() }
      if (r.points.length >= MAX_POINTS) toast(`Uma rota vai até ${MAX_POINTS} pontos.`, true); else saveRoute({ ...r, points: [...r.points, p] })
    } else if (mode === 'medir') a ? setB(p) : setA(p)
  }
  const dropMark = (m: MapMark) => { act(window.atlas.deleteMark(m.id)); if (sel === m.id) setSel(null); toast('Marca apagada.', false, () => act(window.atlas.saveMark(m))) }
  const dropRoute = (r: MapRoute) => { act(window.atlas.deleteRoute(r.id)); if (draft?.id === r.id) { setDraft(null); setMode(null) } toast('Rota apagada.', false, () => act(window.atlas.saveRoute(r))) }
  const pickMark = (id: string, force?: boolean) => { const m = mine.marks.find(x => x.id === id); if (!m) return; if (!force && (mode === 'rota' || mode === 'medir')) return pick(m); setDraft(null); setSel(id); setKind(m.kind) }
  const pickRoute = (id: string, force?: boolean) => { const r = mine.routes.find(x => x.id === id); if (r && (force || !mode)) { setSel(null); setDraft(r) } }
  const routes = [...mine.routes.filter(r => r.id !== draft?.id), ...(draft?.points.length ? [draft] : [])]
  return { map, ext, mine, mode, start, close, kind, setKind, mark, draft, setMode, a, b, setA, setB, height, setHeight, pick, saveMark, saveRoute, dropMark, dropRoute, pickMark, pickRoute, open: !!open,
    own: { marks: mine.show ? mine.marks : [], routes: mine.show ? routes : [], sel: sel ?? draft?.id ?? null, busy: !!mode } }
}
export type Plan = ReturnType<typeof usePlan>

export function PlanTools({ plan }: { plan: Plan }) {
  const T: [Mode, string, typeof MapPin][] = [['marcar', 'Marcar ponto', MapPin], ['rota', 'Traçar rota', RouteIcon], ['medir', 'Medir', Ruler]]
  return <div className="ferramentas">{T.map(([m, name, I]) => <button key={m} className="btn" aria-pressed={plan.mode === m} onClick={() => plan.start(m)}><I size={17} aria-hidden />{name}</button>)}</div>
}
/** Campo que grava enquanto se escreve, sem esperar o banco para mostrar a letra. */
export function Field({ label, value, max, onSave, area, focus }: { label: string; value: string; max: number; onSave: (v: string) => void; area?: boolean; focus?: boolean }) {
  const [v, set] = useState(value), p = { value: v, maxLength: max, onChange: (e: { target: { value: string } }) => { set(e.target.value); onSave(e.target.value) } }
  return <label className="campo"><span>{label}</span>{area ? <textarea rows={2} {...p} /> : <input type="text" autoFocus={focus} {...p} />}</label>
}
export function MortarLine({ distance, height }: { distance: number; height: number }) {
  const s = mortarSetting(distance, height)
  if (s === null || s > MORTAR_MAX + .5 || distance > MORTAR_MAX + 200) return <p className="veredito longe">Longe demais para o morteiro, que vai até {MORTAR_MAX} m.</p>
  return inRange(s) ? <p className="veredito">Morteiro: coloque <b>{Math.round(s)} m</b>.</p> : <p className="veredito longe">Perto demais para o morteiro, que começa em {MORTAR_MIN} m.</p>
}
export function HeightField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return <label className="campo"><span>{value ? `Alvo ${Math.abs(value)} m ${value > 0 ? 'acima' : 'abaixo'} de você` : 'Alvo na mesma altura'}</span><input type="range" aria-label="Altura do alvo" min={-100} max={100} step={5} value={value} onChange={e => onChange(+e.target.value)} /></label>
}
export function PlanCard({ plan }: { plan: Plan }) {
  const { mode, mark, draft, a, b, ext } = plan
  if (mode === 'medir') {
    const d = a && b ? meters(a, b, ext) : 0, deg = a && b ? Math.round(bearing(a, b)) % 360 : 0
    return <div className="cartao" role="group" aria-label="Medir distância">
      {!a ? <p className="pedido">Clique onde você está.</p> : !b ? <p className="pedido">Agora clique no alvo.</p> : <>
        <p className="medida"><b>{dist(d)}</b> rumo {deg}°, {wind(deg)}</p><MortarLine distance={d} height={plan.height} /><HeightField value={plan.height} onChange={plan.setHeight} />
        <p className="legenda">Clique em outro lugar para mudar o alvo.{plan.height !== 0 && ' A correção de altura é uma conta, não um dado oficial.'}</p></>}
      {a && <p className="legenda">Anéis: {MORTAR_MIN} e {MORTAR_MAX} m, o alcance do morteiro.</p>}
      <p className="acoes">{a && <button className="btn" onClick={() => { plan.setA(null); plan.setB(null) }}>Mudar minha posição</button>}<button className="btn" onClick={plan.close}>Fechar</button></p></div>
  }
  if (mode === 'rota' || draft) {
    const n = draft?.points.length ?? 0
    return <div className="cartao" role="group" aria-label="Rota">
      {n < 2 ? <p className="pedido">{n ? 'Clique no próximo ponto.' : 'Clique onde a rota começa.'}</p> : <p className="medida"><b>{dist(routeMeters(draft!.points, ext))}</b> em linha reta entre {n} pontos. A pé, perto de {clock(routeMeters(draft!.points, ext) / FOOT_MS)}; de carro, {clock(routeMeters(draft!.points, ext) / CAR_MS)}.</p>}
      {draft && n > 1 && <><div className="tipos">{(Object.keys(ROUTE_KINDS) as RouteKind[]).map(k => <button key={k} className="chip" aria-pressed={draft.kind === k} onClick={() => plan.saveRoute({ ...draft, kind: k })}>{ROUTE_KINDS[k].name}</button>)}</div>
        <Field key={draft.id} label="Nome da rota" value={draft.name} max={80} onSave={name => plan.saveRoute({ ...draft, name })} /></>}
      <p className="acoes">{mode === 'rota' && n > 0 && <button className="btn" onClick={() => plan.saveRoute({ ...draft!, points: draft!.points.slice(0, -1) })}>Desfazer ponto</button>}
        {mode !== 'rota' && <button className="btn" onClick={() => plan.setMode('rota')}>Continuar rota</button>}
        {mode !== 'rota' && draft && <button className="btn" onClick={() => plan.dropRoute(draft)}>Apagar</button>}
        <button className="btn" onClick={plan.close}>{n > 1 ? 'Pronto' : 'Cancelar'}</button></p></div>
  }
  if (mode !== 'marcar' && !mark) return null
  return <div className="cartao" role="group" aria-label="Marca">
    {!mark && <p className="pedido">Escolha o tipo e clique no mapa.</p>}
    <div className="tipos marcas">{(Object.keys(MARK_KINDS) as MarkKind[]).map(k => <button key={k} className="chip" aria-pressed={(mark?.kind ?? plan.kind) === k} onClick={() => { plan.setKind(k); if (mark) plan.saveMark({ ...mark, kind: k }) }}><KindIcon k={k} size={19} />{MARK_KINDS[k].name}</button>)}</div>
    {mark && <><Field key={mark.id} label="Nome" value={mark.name} max={80} focus onSave={name => plan.saveMark({ ...mark, name })} /><Field key={mark.id + 'n'} label="Anotação" value={mark.note} max={1000} area onSave={note => plan.saveMark({ ...mark, note })} />
      <p className="legenda">Arraste a marca no mapa para mudar de lugar.</p></>}
    <p className="acoes">{mark && <button className="btn" onClick={() => plan.dropMark(mark)}>Apagar</button>}<button className="btn" onClick={plan.close}>{mark ? 'Pronto' : 'Cancelar'}</button></p></div>
}
const SHOWN = 60
export function MineList({ plan, onSee }: { plan: Plan; onSee: (p: Pt) => void }) {
  const { marks, routes, total } = plan.mine
  // Com centenas de marcas, montar a lista inteira atrasaria a abertura do mapa.
  const [all, setAll] = useState(false), some = all ? marks : marks.slice(-SHOWN)
  const see = (p: Pt) => { plan.mine.setShow(true); onSee(p) }
  return <section className="minhas"><h2>Suas marcas e rotas</h2>
    {!total && <p className="vazio">Nada neste mapa ainda. Use Marcar ponto ou Traçar rota, acima do mapa.</p>}
    <ul>{some.map(m => <li key={m.id}><button onClick={() => { plan.close(); plan.pickMark(m.id, true); see(m) }}><KindIcon k={m.kind} /><span>{markName(m)}{m.note && <small>{m.note}</small>}</span></button><Collect small item={{ t: 'marca', id: m.id }} name={markName(m)} /><button className="tirar" title={`Apagar ${markName(m)}`} onClick={() => plan.dropMark(m)}><Trash2 size={16} aria-hidden /></button></li>)}
      {routes.map(r => <li key={r.id}><button onClick={() => { plan.close(); plan.pickRoute(r.id, true); see(r.points[Math.floor(r.points.length / 2)]) }}><RouteIcon size={18} aria-hidden /><span>{r.name || 'Rota sem nome'}<small>{ROUTE_KINDS[r.kind].name}, {dist(routeMeters(r.points, plan.ext))}</small></span></button><Collect small item={{ t: 'rota', id: r.id }} name={r.name || 'Rota sem nome'} /><button className="tirar" title={`Apagar ${r.name || 'rota sem nome'}`} onClick={() => plan.dropRoute(r)}><Trash2 size={16} aria-hidden /></button></li>)}</ul>
    {marks.length > some.length && <button className="btn" onClick={() => setAll(true)}>Mostrar as {marks.length} marcas</button>}</section>
}
/** Calculadora da página do morteiro. */
export function MortarView() {
  const [d, setD] = useState(400), [h, setH] = useState(0)
  return <section className="morteiro"><h2>Quantos metros colocar</h2>
    <label className="campo"><span>Distância no mapa: {d} m</span><input type="range" aria-label="Distância no mapa" min={100} max={750} step={5} value={d} onChange={e => setD(+e.target.value)} /></label>
    <HeightField value={h} onChange={setH} /><MortarLine distance={d} height={h} /><p className="legenda">O alcance é oficial. A correção de altura é uma conta de trajetória e não foi testada em partida.</p></section>
}
