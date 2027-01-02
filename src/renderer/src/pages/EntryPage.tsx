import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { AttachmentData, Entry, MapData, SpotsData, UpdateData, VehicleData, VehicleStat, WeaponData } from '../../../shared/types'
import { currentRotation } from '../../../shared/rotation'
import { Blocks, EvidencePanel, FavButton, Note, Related } from '../components/ui'
import { MapViewer, type Mark } from '../components/MapViewer'
import { MORTAR_MAX, MORTAR_MIN } from '../../../shared/mortar'
import { Collect } from '../components/Collect'
import { want } from '../lib/items'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { fmtDay, km } from '../lib/format'
import { vehicleStat } from '../../../shared/vehicle'
import { STATS } from './Tables'
import { AttachmentView, SLOTS, ThrowableView } from './Gear'
import { ZoneView } from './Basics'
import { activePlan, DrillView } from './Training'
import { KitView } from './Kit'
import { RolesView, ScoringView, SeasonView } from './Competitive'
import { ToolView, WeaponDamage } from './Tools'
import { SchemeView } from '../components/Schemes'
import { MineChip, MineList, MortarView, PlanCard, PlanTools, usePlan } from '../components/MapPlan'
import { LayerChips, SpotList, spotMarks, useLayers } from './Drops'

function Weapon({ e }: { e: Entry<WeaponData> }) {
  const peers = (useStore().list('weapon') as Entry<WeaponData>[]).filter(w => w.data.cls === e.data.cls && w.data.stats)
  const { stats, slots } = e.data
  const parts = (useStore().list('attachment') as Entry<AttachmentData>[]).filter(a => a.data.variants.some(v => v.weapons.includes(e.id)))
  const open = Object.entries(SLOTS).map(([k, name]) => ({ k, name, items: parts.filter(a => a.data.slot === k) }))
  return <>{stats && <section className="indices"><h2>Índices oficiais</h2>
    {STATS.map(([k, short, hint]) => { const avg = peers.reduce((s, p) => s + p.data.stats![k], 0) / peers.length; return <div key={k} title={hint}><span>{k === 'stability' ? short : hint}</span><div className="regua"><i style={{ width: stats[k] + '%' }} /><u style={{ left: avg + '%' }} title={`Média da categoria: ${Math.round(avg)}`} /></div><b>{stats[k]}</b></div> })}
    <p className="legenda">O traço claro marca a média de {peers.length} armas da categoria {e.data.clsShort}, calculada pelo Atlas.</p></section>}
    {slots && stats && <section className="encaixes"><h2>Acessórios que entram nela</h2>{parts.length ? <dl>{open.map(s => <div key={s.k}><dt>{s.name}</dt><dd className="onde">{s.items.length ? s.items.map(a => <button key={a.id} className="chip" onClick={() => go(entryPath(a))}>{a.title}</button>) : <span className="sem">não tem encaixe</span>}</dd></div>)}</dl> : <p>O site oficial não lista acessórios para esta arma.</p>}</section>}</>
}
function Vehicle({ e }: { e: Entry<VehicleData> }) {
  const { byId, list } = useStore(); const d = e.data
  const maps = d.allMaps ? [] : d.maps.map(m => byId.get('mapa/' + m)!).filter(Boolean)
  const best = (k: VehicleStat) => Math.max(...(list('vehicle') as Entry<VehicleData>[]).map(v => v.data[k] ?? 0)), top = best('speedLand'), tough = best('health')
  const rows: [string, string, number][] = []
  for (const [k, name, max] of [['speedLand', 'Velocidade em terra', top], ['speedWater', 'Velocidade na água', top], ['speedAir', 'Velocidade no ar', top], ['health', 'Resistência', tough]] as const) if (d[k]) rows.push([name, vehicleStat(d, k)!, d[k]! / max])
  const why = [...new Set(Object.values(d.now ?? {}).map(n => n.why))]
  rows.push(['Lugares', String(d.seats), d.seats / 6])
  return <><section className="indices largo"><h2>{why.length ? 'Números de hoje' : 'Ficha oficial'}</h2>{rows.map(([n, v, f]) => <div key={n}><span>{n}</span><div className="regua"><i style={{ width: f * 100 + '%' }} /></div><b>{v}</b></div>)}
    <p className="legenda">As barras comparam com o maior valor entre os veículos. {d.health === null && 'A fonte não informa resistência para este.'}</p>{why.length > 0 && <ul className="contas">{why.map(w => <li key={w}>{w}</li>)}</ul>}</section>
    <section><h2>Onde aparece</h2>{d.allMaps ? <p>Em todos os mapas, segundo a ficha oficial.</p> : <p className="onde">{maps.map(m => <button key={m.id} className="chip" onClick={() => go(entryPath(m))}>{m.title}</button>)}</p>}</section></>
}
function MapView({ e }: { e: Entry<MapData> }) {
  const { rotation, user, list } = useStore()
  const [focus, setFocus] = useState<{ x: number; y: number; n: number } | null>(null)
  const plan = usePlan(e), layers = useLayers(e.data.slug), marks = useMemo<Mark[]>(() => [...layers.marks, ...(plan.a ? [{ id: 'a', ...plan.a, kind: 'aviao', label: '', title: 'Você' } as Mark] : []), ...(plan.b ? [{ id: 'b', ...plan.b, kind: 'alvo', label: '', title: 'Alvo' } as Mark] : [])], [layers.on.join(), e.id, plan.a, plan.b])
  // Vindo de uma coleção: abre a marca ou a rota pedida, depois que o mapa se enquadrou.
  useEffect(() => {
    const m = plan.mine.marks.find(x => x.id === want.mark), r = plan.mine.routes.find(x => x.id === want.route); if (!m && !r) return
    const t = setTimeout(() => { want.mark = want.route = ''; const p = m ?? r!.points[r!.points.length >> 1]; m ? plan.pickMark(m.id, true) : plan.pickRoute(r!.id, true); setFocus({ x: p.x, y: p.y, n: Date.now() }) }, 450)
    return () => clearTimeout(t)
  }, [e.id])
  const rot = rotation && currentRotation(rotation, user.settings.region)
  const here = (list('vehicle') as Entry<VehicleData>[]).filter(v => v.data.allMaps || v.data.maps.includes(e.data.slug))
  return <div className="mapa-vista"><div className="barra-mapa"><LayerChips layers={layers} /><MineChip mine={plan.mine} always /><PlanTools plan={plan} /></div>
    <MapViewer map={e} focus={focus} marks={marks} onMark={k => plan.mode ? plan.pick(k, k.title) : setFocus({ x: k.x, y: k.y, n: Date.now() })} own={plan.own} onOwnMark={plan.pickMark} onOwnRoute={plan.pickRoute} onMove={(k, p) => plan.saveMark({ ...k, ...p })}
      onPick={plan.mode ? p => plan.pick(p) : undefined} link={plan.a && plan.b ? [plan.a, plan.b] : null} ring={plan.mode === 'medir' && plan.a ? { ...plan.a, radiusM: [MORTAR_MIN, MORTAR_MAX] } : null} panel={plan.open && <PlanCard plan={plan} />} />
    <MineList plan={plan} onSee={p => setFocus({ x: p.x, y: p.y, n: Date.now() })} />
    {layers.active.length > 0 && <div className="locais-lado">{layers.active.map(s => <SpotList key={s.id} s={s} onPick={p => setFocus({ x: p.x, y: p.y, n: Date.now() })} />)}</div>}
    <div className="mapa-info"><div><dl className="dados"><dt>Lado</dt><dd>{km(e.data.extentCm)} km</dd><dt>Área</dt><dd>{(e.data.extentCm ** 2 / 1e10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km²</dd>
      <dt>Nome na API</dt><dd>{e.data.apiName}</dd>
      {e.data.group === 'rotacao' && <><dt>Ranqueada</dt><dd>{rotation?.ranked.includes(e.data.slug) ? `Sim, ${rotation.rankedShare}%` : 'Não'}</dd><dt>Nesta semana</dt><dd>{rot?.status !== 'atual' ? 'Sem calendário vigente' : rot.maps.includes(e.data.slug) ? 'Disponível na sua região' : 'Fora da sua região'}</dd></>}</dl>
      </div><div>{e.data.pins.length > 0 && <><h2>Ir para</h2><p className="onde">{e.data.pins.map(p => <button key={p.name} className="chip" aria-pressed={focus?.x === p.x && focus.y === p.y} onClick={() => setFocus({ x: p.x, y: p.y, n: Date.now() })}>{p.name}{p.approx && <small> (aproximado)</small>}</button>)}</p></>}
      {e.data.group === 'rotacao' && <><h2>Veículos que aparecem aqui</h2><p className="onde">{here.map(v => <button key={v.id} className="chip" onClick={() => go(entryPath(v))}>{v.title}</button>)}</p></>}</div></div></div>
}
function Spots({ e }: { e: Entry<SpotsData> }) {
  const map = useStore().byId.get('mapa/' + e.data.map) as Entry<MapData>
  const [focus, setFocus] = useState<{ x: number; y: number; n: number } | null>(null), marks = useMemo(() => spotMarks(e), [e.id])
  const see = (p: { x: number; y: number }) => setFocus({ x: p.x, y: p.y, n: Date.now() })
  return <div className="mapa-vista"><MapViewer map={map} focus={focus} marks={marks} onMark={see} /><SpotList s={e} onPick={see} link={false} /></div>
}
function Update({ e }: { e: Entry<UpdateData> }) {
  const { byId } = useStore()
  return <section><h2>Fichas afetadas</h2><ul className="afetadas">{e.data.affects.map(id => { const x = byId.get(id); return x && <li key={id}><button className="link" onClick={() => go(entryPath(x))}>{x.title}</button><span>{e.data.affectsWhy[id]}</span></li> })}</ul>
    <p className="legenda">No console, a atualização chegou em {fmtDay(e.data.releasedConsole)}.</p></section>
}
function LessonEnd({ e }: { e: Entry }) {
  const { user, act, tracks, byId } = useStore()
  const done = user.progress.some(p => p.entryId === e.id)
  const plan = activePlan(user), inPlan = !!plan?.sessions.some(s => s.items.includes(e.id))
  const track = tracks.find(t => t.modules.some(m => m.entryId === e.id))
  const mods = track?.modules.filter(m => m.entryId) ?? [], next = byId.get(mods[mods.findIndex(m => m.entryId === e.id) + 1]?.entryId ?? '')
  return <div className="fim-aula"><button className={'btn' + (done ? '' : ' forte')} aria-pressed={done} onClick={() => act(window.atlas.setProgress(e.id, !done))}>{done && <Check size={17} aria-hidden />}{done ? 'Aula concluída' : 'Concluir aula'}</button>
    {inPlan && <button className="btn" onClick={() => go('academia/plano')}>Voltar ao plano</button>}
    {next && <button className="btn" onClick={() => go(entryPath(next))}>Próxima: {next.title}</button>}</div>
}
export function EntryPage({ id }: { id: string }) {
  const { byId, act, unread } = useStore()
  const e = byId.get(id), news = unread.get(id)
  useEffect(() => { if (e) act(window.atlas.visit(id)) }, [id, !!e, act])
  if (!e) return <div className="fatal"><h1>Este item não está na base</h1><p>Ele pode ter sido removido por um pacote de conteúdo.</p><button className="btn" onClick={() => go('painel')}>Voltar ao painel</button></div>
  return <article className={'entrada t-' + e.type + (e.data.kit || e.data.tool ? ' t-kit' : '')}>
    <header className="cabeca"><div><h1>{e.title}</h1><p>{e.subtitle}. {e.summary}</p></div><div className="guardar"><FavButton id={id} label /><Collect item={{ t: 'ficha', id }} name={e.title} /></div></header>
    {e.review.length > 0 && <div className="aviso"><b>Esta ficha pede revisão.</b> {e.review.join(' ')}</div>}
    {!e.review.length && e.evidence.reviewed?.open && <div className="aviso neutro"><b>Conferida na {e.evidence.reviewed.version}, com um ponto em aberto.</b> {e.evidence.reviewed.open}</div>}
    {news && <div className="aviso"><b>Pode ter mudado.</b> A nota da {news.join(' e da ')} cita este item, e a base ainda não a tem. <button className="link" onClick={() => go('atualizacoes')}>Ver em Atualizações</button></div>}
    <div className="colunas"><div className="corpo">
      {e.type === 'weapon' && <><Weapon e={e} /><WeaponDamage e={e} /></>}{e.data.tool && <ToolView tool={e.data.tool} sim={e.data.sim} />}{e.type === 'vehicle' && <Vehicle e={e} />}{e.type === 'map' && <MapView e={e} />}{e.type === 'spots' && <Spots e={e} />}{e.type === 'drill' && <DrillView e={e} />}
      {e.type === 'attachment' && <AttachmentView e={e} />}{e.type === 'throwable' && <ThrowableView e={e} />}{e.data.zones && <ZoneView modes={e.data.zones} />}{e.data.mortar && <MortarView />}{e.data.kit && <KitView d={e.data.kit} />}{e.data.roles && <RolesView roles={e.data.roles} />}{e.data.scoring && <ScoringView />}{e.data.season && <SeasonView s={e.data.season} />}{e.data.schemes && <SchemeView all={e.data.schemes} />}
      <Blocks body={e.body} />{e.type === 'update' && <Update e={e} />}{e.data.diary && <div><button className="btn forte" onClick={() => go('competitivo/diario')}>Abrir o Diário de partidas</button></div>}<Related ids={e.data.related} />{e.type === 'lesson' && <LessonEnd e={e} />}
      <Note key={id} id={id} /></div>
      <EvidencePanel e={e} /></div>
  </article>
}
