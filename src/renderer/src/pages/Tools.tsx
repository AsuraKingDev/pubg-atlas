import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, Backpack, Check, Copy, Dices, Minus, Plus, RotateCcw, Trash2, TriangleAlert, Undo2, X } from 'lucide-react'
import type { AttachmentData, Entry, GuideData, MapData, ToolId, VehicleData, WeaponData } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { flight, shoot, type Aim, type Ballistics, type HitZone } from '../../../shared/ballistics'
import { atLeastOne, loadoutNotes, partsFor, PART_SLOTS, placesFor, squadNotes, swapGun, wilson, type Loadout, type LoadGun, type Player, type Sample, type Squad } from '../../../shared/builds'
import { DEFAULT_CHOICE, kitGuns } from '../../../shared/kit'
import { CAR_MS, FOOT_MS, routeMeters, ROUTE_KINDS } from '../../../shared/plan'
import { clock } from '../../../shared/zone'
import { nextCircle, options, run, simPhase, stayOdds, type Circle, type SimData } from '../../../shared/zonesim'
import type { Pt } from '../../../shared/drop'
import { FavButton, PageHead, Pending, Status } from '../components/ui'
import { LineChart } from '../components/LineChart'
import { MapViewer, type Mark } from '../components/MapViewer'
import { Field, MineList, PlanCard, PlanTools, usePlan } from '../components/MapPlan'
import { Collect } from '../components/Collect'
import { want } from '../lib/items'
import { useStore } from '../lib/store'
import { dist } from '../lib/format'
import { entryPath, go } from '../lib/router'
import { Pick } from './Kit'
import { SLOTS } from './Gear'
import { Filter } from './Tables'

type Weapon = Entry<WeaponData>
const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
const num = (n: number, d = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: d }), sec = (n: number) => `${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`
const pct = (n: number) => `${num(n * 100, n > 0 && n < .1 ? 1 : 0)}%`
const NONE = <span className="sem">sem dado</span>

const GROUPS: [string, string, [to: string, name: string, text: string, place: string][]][] = [
  ['armas', 'Armas', []],
  ['montar', 'Equipamento e equipe', [['mochila', 'Mochila', 'Quanto levar de munição, cura, energia e granadas.', 'Em Mochila']]],
  ['mapa', 'Mapa e zona', [['drops', 'Planejador de drop', 'Marque a rota do avião e o alvo e veja onde saltar.', 'Em Drops'], ['fundamentos/guia/morteiro', 'Morteiro', 'Quantos metros colocar para a distância e a altura do alvo.', 'Em Fundamentos']]],
  ['', 'Treinar e registrar', [['academia/plano', 'Plano de treino', 'Uma rotina feita para as suas dificuldades e o seu tempo.', 'Em Academia'], ['competitivo/diario', 'Diário de partidas', 'Registre decisões no mapa e veja onde você mais erra.', 'Em Competitivo'], ['competitivo/guia/pontuacao', 'Pontuação de campeonato', 'Some colocação e abates e compare duas equipes.', 'Em Competitivo']]],
]
export function Tools() {
  const { list, byId } = useStore(), a = areaById('ferramentas')!, all = (list('guide') as Entry<GuideData>[]).filter(e => e.area === a.id)
  return <><PageHead title={a.name}>{a.purpose}</PageHead><div className="temas">{GROUPS.map(([k, n, links]) => <section key={n}><h2>{n}</h2><ul>
    {all.filter(e => e.data.group === k).map(e => <li key={e.id}><button onClick={() => go(entryPath(e))}><b>{e.title}</b><span>{e.summary}</span></button><Status e={e} /><FavButton id={e.id} /></li>)}
    {links.filter(([to]) => !to.includes('guia/') || byId.has(to.slice(to.indexOf('guia/')))).map(([to, name, text, place]) => <li key={to}><button onClick={() => go(to)}><b>{name}</b><span>{text}</span></button><small>{place}</small><ArrowRight size={17} aria-hidden /></li>)}</ul></section>)}</div><Pending area={a} /></>
}
export function ToolView({ tool, sim }: { tool: ToolId; sim?: SimData }) {
  const b = useStore().ballistics
  if (tool === 'mapa') return <WorkMap />
  if (tool === 'loot') return <LootView />
  if (tool === 'squad') return <SquadView />
  if (tool === 'zona') return sim ? <ZoneSim d={sim} /> : null
  if (!b) return <p className="vazio">Os dados de dano não estão na base. Reinstale o aplicativo.</p>
  return tool === 'comparador' ? <Compare b={b} /> : tool === 'recuo' ? <RecoilView b={b} /> : <LoadoutView b={b} />
}

const useWeapons = (ids?: (id: string) => boolean) => { const all = useStore().list('weapon') as Weapon[]; return useMemo(() => all.filter(w => w.data.ammo && (!ids || ids(w.id))), [all]) }
function GunOptions({ guns }: { guns: Weapon[] }) {
  return [...new Set(guns.map(g => g.data.clsName))].map(n => <optgroup key={n} label={n}>{guns.filter(g => g.data.clsName === n).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</optgroup>)
}

/* Comparador */
export const SERIES = ['#c98500', '#3987e5', '#e66767', '#9085e9'], RANGE = 500
let lastPicks: (string | null)[] = ['arma/m416', 'arma/akm', null, null]
/** Abre o comparador com esta arma no primeiro lugar. */
export function compareWith(id: string) { if (!lastPicks.includes(id)) lastPicks = [id, lastPicks[0], null, null]; go('ferramentas/guia/comparador') }
function Compare({ b }: { b: Ballistics }) {
  const guns = useWeapons(id => id in b.guns), [picks, setP] = useState(lastPicks), [aim, setAim] = useState<Aim>({ zone: 'tronco', vest: 2, helmet: 2, m: 50 }), [metric, setMetric] = useState('ttk')
  const setPicks = (p: (string | null)[]) => { lastPicks = p; setP(p) }, title = (id: string) => guns.find(g => g.id === id)?.title ?? id
  const on = picks.flatMap((id, i) => id && b.guns[id] ? [{ id, i, name: title(id), g: b.guns[id], s: shoot(b, b.guns[id], aim) }] : [])
  const zone = b.zones.find(z => z.id === aim.zone)!, stats = (id: string) => guns.find(g => g.id === id)?.data.stats
  const key = `${picks.join()}${aim.zone}${aim.vest}${aim.helmet}${metric}`
  const lines = useMemo(() => on.map(x => ({ id: x.id, name: x.name, color: SERIES[x.i], points: Array.from({ length: RANGE / 5 + 1 }, (_, k): [number, number | null] => { const s = shoot(b, x.g, { ...aim, m: k * 5 }); return [k * 5, metric === 'ttk' ? s.ttk : s.damage] }) })), [key])
  const rank = useMemo(() => guns.map(w => ({ w, s: shoot(b, b.guns[w.id], aim) })).filter(x => x.s.ttk !== null).sort((x, y) => x.s.ttk! - y.s.ttk! || x.s.hits - y.s.hits || y.s.damage - x.s.damage).slice(0, 6), [aim, guns])
  const best = on.filter(x => x.s.ttk !== null).sort((x, y) => x.s.ttk! - y.s.ttk!), tie = best.length > 1 && Math.abs(best[0].s.ttk! - best[1].s.ttk!) < .005
  const free = picks.indexOf(null)
  const rows: [string, (x: typeof on[number]) => ReactNode, ((x: typeof on[number]) => number | null)?][] = [
    ['Tempo para derrubar', x => x.s.ttk === null ? isFinite(x.s.hits) ? NONE : 'não derruba' : sec(x.s.ttk), x => x.s.ttk],
    ['Tiros para derrubar', x => isFinite(x.s.hits) ? <>{x.s.hits}{x.s.reload && <small>mais que um carregador</small>}</> : 'não derruba', x => isFinite(x.s.hits) ? x.s.hits : null],
    ['Dano por tiro', x => <>{num(x.s.damage)}{x.g.pellets > 1 && <small>{x.g.pellets} bagos no alvo</small>}</>, x => -x.s.damage],
    ['Voo da bala', x => { const f = flight(x.g, aim.m); return f === null ? NONE : sec(f) }, x => flight(x.g, aim.m)],
    ['Cadência', x => x.g.rpm ? `${x.g.rpm} por min` : NONE], ['Carregador comum', x => x.g.mag ? `${x.g.mag} tiros` : NONE], ['Recarga', x => sec(x.g.reload), x => x.g.reload],
    ['Estabilidade (índice oficial)', x => stats(x.id)?.stability ?? NONE, x => stats(x.id) ? -stats(x.id)!.stability : null]]
  return <section className="comparar" aria-label="Comparar armas">
    <div className="disputa">{picks.map((id, i) => id ? <div key={i} className="arma-lado"><i style={{ background: SERIES[i] }} aria-hidden /><select aria-label={`Arma ${i + 1}`} value={id} onChange={e => setPicks(picks.map((x, n) => n === i ? e.target.value : x))}><GunOptions guns={guns.filter(g => g.id === id || !picks.includes(g.id))} /></select>
      {on.length > 1 && <button className="tirar" title={`Tirar ${title(id)}`} onClick={() => setPicks(picks.map((x, n) => n === i ? null : x))}><X size={16} aria-hidden /></button>}</div> : null)}
      {free >= 0 && <button className="btn" onClick={() => setPicks(picks.map((x, n) => n === free ? guns.find(g => !picks.includes(g.id))!.id : x))}><Plus size={16} aria-hidden />Arma</button>}</div>
    <div className="condicoes"><label className="campo"><span>Onde acerta</span><select value={aim.zone} onChange={e => setAim({ ...aim, zone: e.target.value as HitZone })}>{b.zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
      {zone.armor ? <Pick label={zone.armor === 'colete' ? 'Colete do alvo' : 'Capacete do alvo'} value={zone.armor === 'colete' ? aim.vest : aim.helmet} options={[[0, 'Sem'], [1, 'Nível 1'], [2, 'Nível 2'], [3, 'Nível 3']]} set={v => setAim(zone.armor === 'colete' ? { ...aim, vest: v } : { ...aim, helmet: v })} /> : <p className="legenda">Esta parte do corpo não tem proteção.</p>}
      <label className="campo"><span>Distância: {aim.m} m</span><input type="range" aria-label="Distância do alvo" min={0} max={RANGE} step={5} value={aim.m} onChange={e => setAim({ ...aim, m: +e.target.value })} /></label></div>
    {best.length > 0 && <p className="veredito" role="status">{on.length < 2 ? <>A {aim.m} m, <b>{best[0].name}</b> derruba em {sec(best[0].s.ttk!)}, com {best[0].s.hits} {best[0].s.hits === 1 ? 'tiro' : 'tiros'}.</> : tie ? <>A {aim.m} m, <b>{best.filter(x => x.s.ttk! - best[0].s.ttk! < .005).map(x => x.name).join(' e ')}</b> empatam: {sec(best[0].s.ttk!)}.</> : <>A {aim.m} m, <b>{best[0].name}</b> derruba primeiro: {sec(best[0].s.ttk!)}, com {best[0].s.hits} {best[0].s.hits === 1 ? 'tiro' : 'tiros'}.</>}</p>}
    <div><Filter value={metric} set={setMetric} options={[['ttk', 'Tempo para derrubar'], ['dano', 'Dano por tiro']]} /><LineChart lines={lines} max={RANGE} at={aim.m} label={metric === 'ttk' ? 'Tempo para derrubar em segundos' : 'Dano por tiro'} step={metric === 'ttk'} fmt={n => metric === 'ttk' ? sec(n) : num(n, 0)} onAt={m => setAim({ ...aim, m })} />
      <p className="legenda">{metric === 'ttk' ? 'Quanto mais baixo, mais rápido.' : 'Quanto mais alto, mais dano.'} Clique no gráfico para fixar a distância da tabela.</p></div>
    <table className="boletim lado-a-lado"><thead><tr><th scope="col">A {aim.m} m</th>{on.map(x => <th key={x.id} scope="col"><i style={{ background: SERIES[x.i] }} aria-hidden /><button className="link" onClick={() => go('armas/' + x.id)}>{x.name}</button></th>)}</tr></thead>
      <tbody>{rows.map(([n, show, rank]) => { const v = rank ? on.map(rank) : [], ok = v.filter((x): x is number => x !== null), lo = Math.min(...ok), win = on.length > 1 && ok.some(x => x > lo + 1e-6); return <tr key={n}><th scope="row">{n}</th>{on.map((x, i) => { const top = win && v[i] !== null && v[i]! <= lo + 1e-6; return <td key={x.id} className={top ? 'melhor' : ''}>{show(x)}{top && <span className="oculto"> (melhor)</span>}</td> })}</tr> })}</tbody></table>
    <section className="ranking"><h2>As mais rápidas nestas condições</h2><ol>{rank.map(({ w, s }) => <li key={w.id}><button disabled={picks.includes(w.id) || free < 0} title={picks.includes(w.id) ? 'Já está na comparação' : free < 0 ? 'Tire uma arma para pôr outra' : `Comparar ${w.title}`} onClick={() => setPicks(picks.map((x, n) => n === free ? w.id : x))}><b>{w.title}</b><span>{sec(s.ttk!)}</span><small>{s.hits} {s.hits === 1 ? 'tiro' : 'tiros'}</small></button></li>)}</ol></section>
  </section>
}
/** Resumo de dano na ficha da arma. */
export function WeaponDamage({ e }: { e: Weapon }) {
  const b = useStore().ballistics, g = b?.guns[e.id]; if (!b || !g) return null
  const far = [0, 50, 100, 200, 300].filter(m => m === 0 || shoot(b, g, { zone: 'tronco', vest: 0, helmet: 0, m }).damage > 0), cell = (zone: HitZone, lv: number, m: number) => { const s = shoot(b, g, { zone, vest: lv, helmet: lv, m }); return <td key={m}>{s.hits} {s.hits === 1 ? 'tiro' : 'tiros'}<small>{s.ttk === null ? 'cadência sem dado' : sec(s.ttk)}</small></td> }
  return <section className="ficha"><h2>Tiros para derrubar <span className="status s-comunidade">Informação da comunidade</span></h2>
    <table><thead><tr><th scope="col">Acertando</th>{far.map(m => <th key={m} scope="col">{m} m</th>)}</tr></thead><tbody>
      {([['Tronco, sem colete', 'tronco', 0], ['Tronco, colete 2', 'tronco', 2], ['Tronco, colete 3', 'tronco', 3], ['Cabeça, capacete 2', 'cabeca', 2], ['Cabeça, capacete 3', 'cabeca', 3]] as [string, HitZone, number][]).map(([n, z, lv]) => <tr key={n}><th scope="row">{n}</th>{far.map(m => cell(z, lv, m))}</tr>)}</tbody></table>
    <p className="legenda">Valores da atualização {b.version}, com todos os tiros no mesmo lugar.{g.pellets > 1 && ' Conta todos os bagos no alvo.'}</p>
    <button className="btn" onClick={() => compareWith(e.id)}>Comparar com outra arma</button></section>
}

/* Recuo */
let lastRec = 'arma/m416', lastCls = 'ar'
function RecoilView({ b }: { b: Ballistics }) {
  const guns = useWeapons(id => !!b.guns[id]?.recoil), parts = useStore().list('attachment') as Entry<AttachmentData>[], [cls, setCls] = useState(lastCls), [sel, setSel] = useState(lastRec), [by, setBy] = useState<'v' | 'h' | 'e'>('v')
  const val = (w: Weapon, k: 'v' | 'h' | 'e') => k === 'e' ? w.data.stats?.stability ?? -1 : b.guns[w.id].recoil![k]
  const rows = guns.filter(w => cls === 'todas' || w.data.cls === cls).sort((x, y) => by === 'e' ? val(y, 'e') - val(x, 'e') : val(x, by) - val(y, by)), w = rows.find(x => x.id === sel) ?? rows[0], top = { v: Math.max(...guns.map(x => val(x, 'v'))), h: Math.max(...guns.map(x => val(x, 'h'))), e: 100 }
  const help = (k: 'v' | 'h') => parts.filter(p => p.data.variants.some(v => v.weapons.includes(w.id))).flatMap(p => p.data.effects.filter(e => e.k === k && e.pct > 0).map(e => ({ p, e }))).sort((x, y) => y.e.pct - x.e.pct)
  const COLS: ['v' | 'h' | 'e', string][] = [['v', 'Subida'], ['h', 'Desvio lateral'], ['e', 'Estabilidade oficial']]
  const Help = ({ k, title }: { k: 'v' | 'h'; title: string }) => { const h = help(k); return <div><h3>{title}</h3>{h.length ? <ul className="ajuda">{h.map(({ p, e }) => <li key={p.id}><button className="link" onClick={() => go(entryPath(p))}>{p.title}</button><b>{e.pct}%</b><small>{SLOTS[p.data.slot]}</small></li>)}</ul> : <p className="vazio">Nenhuma peça desta arma tem porcentagem publicada.</p>}</div> }
  const drill = w.data.ammo === '7.62mm' ? 'treino/carregador-762' : ['ar', 'smg', 'lmg'].includes(w.data.cls) ? 'treino/carregador-100' : 'treino/rajadas-curtas'
  return <section className="recuo" aria-label="Recuo por arma"><Filter value={cls} set={c => { lastCls = c; setCls(c) }} options={[['todas', 'Todas'], ...new Map(guns.map(g => [g.data.cls, g.data.clsShort]))]} />
    <div className="recuo-corpo"><table className="boletim barras"><thead><tr><th scope="col">Arma</th>{COLS.map(([k, n]) => <th key={k} scope="col" aria-sort={by === k ? (k === 'e' ? 'descending' : 'ascending') : undefined}><button onClick={() => setBy(k)}>{n}</button></th>)}</tr></thead>
      <tbody>{rows.map(x => <tr key={x.id} className={x === w ? 'atual' : ''} onClick={() => { lastRec = x.id; setSel(x.id) }}><th scope="row"><button aria-pressed={x === w}>{x.title}</button></th>{COLS.map(([k]) => <td key={k}>{val(x, k) < 0 ? NONE : <span><i style={{ width: val(x, k) / top[k] * 100 + '%' }} className={'b-' + k} /><b>{num(val(x, k))}</b></span>}</td>)}</tr>)}</tbody></table>
      <div className="recuo-lado"><h2>{w.title}</h2><Help k="v" title="Para segurar a subida" /><Help k="h" title="Para segurar o desvio" /><p className="legenda">Porcentagens das notas oficiais. As outras peças de boca ajudam, mas não têm número publicado.</p>
        <div className="acoes"><button className="btn forte" onClick={() => go('academia/' + drill)}>Treinar esta arma</button><button className="btn" onClick={() => compareWith(w.id)}>Comparar dano</button></div></div></div>
    <p className="legenda">Em Subida e Desvio, menor é mais fácil de segurar. Em Estabilidade, maior é melhor. Clique no título para ordenar.</p></section>
}

/* Montagens salvas */
/** Lista de montagens com criar, copiar e apagar. O rascunho só vai ao banco quando tem conteúdo. */
function useBuilds<T extends { id: string; at: string; name: string }>(kind: 'loadout' | 'squad', saved: T[], blank: () => T, filled: (x: T) => boolean) {
  const { act, toast } = useStore(), [d, setD] = useState<T>(() => saved.find(s => s.id === want.build) ?? saved[saved.length - 1] ?? blank())
  useEffect(() => { want.build = '' }, [])
  const save = (x: T) => act(window.atlas.saveBuild(kind, x as never))
  const change = (p: Partial<T>) => { const n = { ...d, ...p }; setD(n); if (filled(n) || saved.some(s => s.id === n.id)) save(n) }
  const drop = () => { const old = d; act(window.atlas.deleteBuild(old.id)); setD(saved.filter(s => s.id !== old.id).at(-1) ?? blank()); toast('Apagado.', false, () => { save(old); setD(old) }) }
  const copy = () => { const n = { ...d, id: newId(), at: new Date().toISOString(), name: `${d.name || 'Sem nome'} (cópia)`.slice(0, 60) }; setD(n); save(n) }
  return { d, setD, change, drop, copy, fresh: () => setD(blank()), kept: saved.some(s => s.id === d.id), kind }
}
function Shelf<T extends { id: string; name: string }>({ b, saved, what }: { b: ReturnType<typeof useBuilds<any>>; saved: T[]; what: string }) {
  return <div className="estante"><div className="onde">{saved.map(s => <button key={s.id} className="chip" aria-pressed={s.id === b.d.id} onClick={() => b.setD(s)}>{s.name || 'Sem nome'}</button>)}<button className="chip" aria-pressed={!b.kept} onClick={b.fresh}><Plus size={14} aria-hidden /> {what}</button></div>
    <div className="nomear"><Field key={b.d.id} label="Nome" value={b.d.name} max={60} onSave={name => b.change({ name })} />{b.kept && <><button className="btn" onClick={b.copy}><Copy size={16} aria-hidden />Copiar</button><Collect item={{ t: b.kind, id: b.d.id }} name={b.d.name || 'Sem nome'} /><button className="btn" onClick={b.drop}><Trash2 size={16} aria-hidden />Apagar</button></>}</div></div>
}

/* Loadout */
const REACH = [10, 50, 100, 200, 300]
function LoadoutView({ b }: { b: Ballistics }) {
  const { user, list, byId, act } = useStore(), guns = useWeapons(), parts = list('attachment') as Entry<AttachmentData>[], w = (id: string) => byId.get(id) as Weapon | undefined
  const none = (): LoadGun => ({ w: '', parts: {} }), box = useBuilds<Loadout>('loadout', user.loadouts, () => ({ id: newId(), at: new Date().toISOString(), name: '', guns: [none(), none()] }), x => x.guns.some(g => g.w)), { d } = box
  const [vs, setVs] = useState(''), other = user.loadouts.find(l => l.id === vs && l.id !== d.id), kit = byId.get('guia/mochila')?.data.kit
  const set = (i: number, g: LoadGun) => box.change({ guns: d.guns.map((x, n) => n === i ? g : x) as Loadout['guns'] })
  const pack = () => { const known = kitGuns(guns, Object.keys(kit.ammo)).map(g => g.id), [w1, w2] = d.guns.map(g => g.w).filter(x => known.includes(x)); act(window.atlas.saveSettings({ kit: { ...DEFAULT_CHOICE, ...user.settings.kit, w1: w1 ?? DEFAULT_CHOICE.w1, w2: w2 ?? '' } })).then(() => go('mochila')) }
  const notes = loadoutNotes([w(d.guns[0].w), w(d.guns[1].w)])
  return <section className="montagem" aria-label="Montar loadout"><Shelf b={box} saved={user.loadouts} what="Nova montagem" />
    <div className="duas iguais">{d.guns.map((g, i) => <div key={i} className="arma-montada"><label className="campo"><span>{i ? 'Segunda arma' : 'Arma principal'}</span><select value={g.w} onChange={e => set(i, swapGun(g, e.target.value, parts))}><option value="">Nenhuma</option><GunOptions guns={guns} /></select></label>
      {g.w && <div className="pecas">{PART_SLOTS.map(s => { const o = partsFor(parts, g.w, s); return o.length > 0 && <label key={s} className="campo"><span>{SLOTS[s]}</span><select aria-label={`${SLOTS[s]}, ${i ? 'segunda arma' : 'arma principal'}`} value={g.parts[s] ?? ''} onChange={e => { const p = { ...g.parts }; e.target.value ? p[s] = e.target.value : delete p[s]; set(i, { ...g, parts: p }) }}><option value="">Vazio</option>{o.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label> })}
        {!PART_SLOTS.some(s => partsFor(parts, g.w, s).length) && <p className="legenda">O site oficial não lista peças para esta arma.</p>}</div>}
      <Effects g={g} parts={parts} /></div>)}</div>
    {notes.map(n => <p key={n} className="veredito longe">{n}</p>)}
    {d.guns.some(g => g.w) && <><Reach b={b} sets={[d, ...(other ? [other] : [])]} title={id => w(id)?.title ?? id} />
      <div className="acoes">{user.loadouts.length > 1 && <label className="campo linha"><span>Comparar com</span><select value={other ? vs : ''} onChange={e => setVs(e.target.value)}><option value="">Nenhuma</option>{user.loadouts.filter(l => l.id !== d.id).map(l => <option key={l.id} value={l.id}>{l.name || 'Sem nome'}</option>)}</select></label>}
        {kit && <button className="btn forte" onClick={pack}><Backpack size={16} aria-hidden />Montar a mochila com esta dupla</button>}</div>
      {other && <section><h2>Peças de {other.name || 'Sem nome'}</h2><div className="duas iguais">{other.guns.map((g, i) => g.w && <div key={i}><h3>{w(g.w)?.title}</h3><p>{PART_SLOTS.map(s => g.parts[s]).filter(Boolean).map(p => byId.get(p!)?.title).join(', ') || 'Sem peças.'}</p><Effects g={g} parts={parts} /></div>)}</div></section>}</>}
  </section>
}
function Effects({ g, parts }: { g: LoadGun; parts: Entry<AttachmentData>[] }) {
  const on = Object.values(g.parts).map(p => parts.find(x => x.id === p)).filter(p => !!p), by = new Map<string, string[]>()
  for (const p of on) for (const e of p.data.effects) by.set(e.name, [...by.get(e.name) ?? [], `${e.pct > 0 ? '+' : '−'}${Math.abs(e.pct)}% (${p.title})`])
  const mute = on.filter(p => !p.data.effects.length && p.data.slot !== 'sight')
  if (!on.length) return null
  return <dl className="efeitos">{[...by].map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v.join(', ')}</dd></div>)}{mute.length > 0 && <div><dt>Sem número publicado</dt><dd>{mute.map(p => p.title).join(', ')}</dd></div>}</dl>
}
function Reach({ b, sets, title }: { b: Ballistics; sets: Loadout[]; title: (id: string) => string }) {
  const aim = (m: number): Aim => ({ zone: 'tronco', vest: 2, helmet: 2, m }), t = (id: string, m: number) => b.guns[id] ? shoot(b, b.guns[id], aim(m)) : null
  return <section><h2>Tempo para derrubar por distância</h2><table className="boletim lado-a-lado"><thead><tr><th scope="col">Tronco, colete 2</th>{REACH.map(m => <th key={m} scope="col">{m} m</th>)}</tr></thead>
    {sets.map(l => { const ids = l.guns.map(g => g.w).filter(Boolean); return <tbody key={l.id}>{sets.length > 1 && <tr><th colSpan={6} scope="colgroup" className="grupo">{l.name || 'Sem nome'}</th></tr>}{ids.map((id, i) => <tr key={i}><th scope="row">{title(id)}</th>{REACH.map(m => { const s = t(id, m), lo = Math.min(...ids.map(x => t(x, m)?.ttk ?? Infinity)), top = ids.length > 1 && ids[0] !== ids[1] && s?.ttk != null && s.ttk <= lo + 1e-6
      return <td key={m} className={top ? 'melhor' : ''}>{!s ? NONE : !isFinite(s.hits) ? 'não alcança' : <>{s.ttk === null ? 'cadência sem dado' : sec(s.ttk)}<small>{s.hits} {s.hits === 1 ? 'tiro' : 'tiros'}</small></>}{top && <span className="oculto"> (melhor da dupla)</span>}</td> })}</tr>)}</tbody> })}</table></section>
}

/* Squad */
function SquadView() {
  const { user, byId } = useStore(), guns = useWeapons(), roles = (byId.get('guia/funcoes')?.data as GuideData | undefined)?.roles ?? []
  const start = ['igl', 'entry', 'support', 'dmr'], box = useBuilds<Squad>('squad', user.squads, () => ({ id: newId(), at: new Date().toISOString(), name: '', players: start.map(role => ({ name: '', role, w: ['', ''] })) }), x => x.players.some(p => p.name || p.w.some(Boolean))), { d } = box
  const set = (i: number, p: Partial<Player>) => box.change({ players: d.players.map((x, n) => n === i ? { ...x, ...p } : x) })
  const notes = squadNotes(d, id => byId.get(id) as Weapon | undefined, id => roles.find(r => r.id === id)?.name ?? id)
  return <section className="montagem" aria-label="Planejar squad"><Shelf b={box} saved={user.squads} what="Novo squad" />
    <div className="time">{d.players.map((p, i) => { const r = roles.find(x => x.id === p.role), who = p.name || `Jogador ${i + 1}`; return <div key={d.id + i} className="jogador"><div className="jogador-nome"><Field label={`Jogador ${i + 1}`} value={p.name} max={40} onSave={name => set(i, { name })} />{d.players.length > 1 && <button className="tirar" title={`Tirar ${who}`} onClick={() => box.change({ players: d.players.filter((_, n) => n !== i) })}><X size={16} aria-hidden /></button>}</div>
      <label className="campo"><span>Função</span><select aria-label={`Função de ${who}`} value={p.role} onChange={e => set(i, { role: e.target.value })}><option value="">Sem função</option>{roles.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {[0, 1].map(k => <label key={k} className="campo"><span>{k ? 'Segunda arma' : 'Arma principal'}</span><select aria-label={`${k ? 'Segunda arma' : 'Arma principal'} de ${who}`} value={p.w[k]} onChange={e => set(i, { w: p.w.map((x, n) => n === k ? e.target.value : x) as [string, string] })}><option value="">Nenhuma</option><GunOptions guns={guns} /></select></label>)}
      {r && <p className="legenda">Leva: {r.carry}</p>}</div> })}
      {d.players.length < 4 && <button className="btn" onClick={() => box.change({ players: [...d.players, { name: '', role: '', w: ['', ''] }] })}><Plus size={16} aria-hidden />Jogador</button>}</div>
    <section><h2>O que o plano cobre</h2><ul className="confere">{notes.map(n => <li key={n.text} className={n.ok ? 'ok' : 'falta'}>{n.ok ? <Check size={17} aria-label="Coberto" /> : <TriangleAlert size={17} aria-label="Falta" />}{n.text}</li>)}</ul></section></section>
}

/* Loot */
function LootView() {
  const { user, act, toast, info } = useStore(), all = user.samples, [id, setId] = useState(all.at(-1)?.id ?? ''), s = all.find(x => x.id === id), [places, setPlaces] = useState(5)
  const save = (x: Sample) => act(window.atlas.saveBuild('sample', x)), add = (n: number, k: number) => s && save({ ...s, n: s.n + n, k: s.k + k })
  const fresh = () => { const x: Sample = { id: newId(), at: new Date().toISOString(), item: '', unit: 'prédio', where: '', version: info.latestUpdate, n: 0, k: 0 }; save(x); setId(x.id) }
  const drop = (x: Sample) => { act(window.atlas.deleteBuild(x.id)); setId(all.filter(y => y.id !== x.id).at(-1)?.id ?? ''); toast('Amostra apagada.', false, () => { save(x); setId(x.id) }) }
  const w = s && wilson(s.k, s.n), digits = (v: string) => Math.min(99999, +v.replace(/\D/g, '').slice(0, 5)), item = s?.item || 'o item', unit = s?.unit || 'lugar'
  return <section className="montagem loot" aria-label="Calcular chance de loot"><div className="onde">{all.map(x => <button key={x.id} className="chip" aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.item || 'Sem nome'}{x.where && `, ${x.where}`}</button>)}<button className={all.length ? 'chip' : 'btn forte'} onClick={fresh}><Plus size={15} aria-hidden /> Nova amostra</button></div>
    {!s ? <p className="vazio">Crie uma amostra e conte alguns lugares na próxima partida.</p> : <div className="amostra-corpo" key={s.id}><div className="contagem">
      <Field label="O que você procura" value={s.item} max={60} onSave={v => save({ ...s, item: v })} /><Field label="Onde (mapa e lugar)" value={s.where} max={80} onSave={v => save({ ...s, where: v })} /><Field label="Unidade (prédio, garagem, caixa)" value={s.unit} max={40} onSave={v => save({ ...s, unit: v })} />
      <div className="placar-loot"><label className="campo"><span>Revistados</span><input inputMode="numeric" aria-label="Lugares revistados" value={s.n} onFocus={e => e.target.select()} onChange={e => { const n = digits(e.target.value); save({ ...s, n, k: Math.min(s.k, n) }) }} /></label><label className="campo"><span>Achei em</span><input inputMode="numeric" aria-label="Lugares em que achei" value={s.k} onFocus={e => e.target.select()} onChange={e => { const k = digits(e.target.value); save({ ...s, k, n: Math.max(s.n, k) }) }} /></label></div>
      <div className="acoes"><button className="btn forte" onClick={() => add(1, 1)}><Plus size={16} aria-hidden />Achei</button><button className="btn" onClick={() => add(1, 0)}><Minus size={16} aria-hidden />Não achei</button><button className="btn" onClick={() => drop(s)}><Trash2 size={16} aria-hidden />Apagar</button></div>
      <p className="legenda">Contagem na atualização {s.version || 'não informada'}.</p>{s.version !== info.latestUpdate && <p className="veredito longe">A base já está na {info.latestUpdate}. O loot pode ter mudado: comece outra amostra.</p>}</div>
      <div className="resultado">{!w ? <p className="vazio">Marque o primeiro lugar para ver a conta.</p> : <><p className="chance"><b>{pct(w.p)}</b> dos lugares tinham {item}</p>
        <div className="faixa-chance" role="img" aria-label={`Entre ${pct(w.lo)} e ${pct(w.hi)}, com 95% de confiança`}><i style={{ left: w.lo * 100 + '%', width: Math.max(.6, (w.hi - w.lo) * 100) + '%' }} /><u style={{ left: w.p * 100 + '%' }} /></div><div className="regua-chance" aria-hidden>{[0, 25, 50, 75, 100].map(n => <span key={n}>{n}%</span>)}</div>
        <p>A chance real deve estar entre <b>{pct(w.lo)}</b> e <b>{pct(w.hi)}</b>. Amostra de {s.n} {s.n === 1 ? 'lugar' : 'lugares'}, 95% de confiança.</p>
        {s.n < 30 && <p className="veredito longe">Amostra pequena. Conte pelo menos 30 lugares antes de mudar o seu plano.</p>}
        <label className="campo"><span>Se você revistar {places} {places === 1 ? 'lugar' : 'lugares'} ({unit})</span><input type="range" aria-label="Quantos lugares revistar" min={1} max={40} value={places} onChange={e => setPlaces(+e.target.value)} /></label>
        <p className="veredito" role="status">Chance de achar pelo menos um: <b>{pct(atLeastOne(w.lo, places))} a {pct(atLeastOne(w.hi, places))}</b>.</p>
        <p className="legenda">{w.lo > 0 ? `Para ter 90% de chance, conte com ${placesFor(w.hi, .9)} a ${placesFor(w.lo, .9)} lugares.` : 'Ainda não dá para dizer quantos lugares bastam: você não achou nenhum.'} A conta supõe que um lugar não influencia o outro.</p></>}</div></div>}
  </section>
}

/* Mapa de trabalho */
let lastMap = 'mapa/erangel'
const useMaps = (ok: (m: Entry<MapData>) => boolean) => { const all = useStore().list('map') as Entry<MapData>[]; return useMemo(() => all.filter(ok), [all]) }
function MapPick({ maps, value, set }: { maps: Entry<MapData>[]; value: string; set: (id: string) => void }) { return <Filter value={value} set={set} options={maps.map(m => [m.id, m.title])} /> }
function WorkMap() {
  const maps = useMaps(m => m.data.group === 'rotacao'), [id, setId] = useState(lastMap), map = maps.find(m => m.id === id) ?? maps[0]
  return <div className="mapa-vista"><MapPick maps={maps} value={map.id} set={x => { lastMap = x; setId(x) }} /><WorkArea key={map.id} map={map} /></div>
}
function WorkArea({ map }: { map: Entry<MapData> }) {
  const plan = usePlan(map), [focus, setFocus] = useState<{ x: number; y: number; n: number } | null>(null), routes = plan.mine.routes
  const marks = useMemo<Mark[]>(() => [...(plan.a ? [{ id: 'a', ...plan.a, kind: 'aviao', label: '', title: 'Você' } as Mark] : []), ...(plan.b ? [{ id: 'b', ...plan.b, kind: 'alvo', label: '', title: 'Alvo' } as Mark] : [])], [plan.a, plan.b])
  return <><div className="barra-mapa"><PlanTools plan={plan} /></div>
    <MapViewer map={map} focus={focus} marks={marks} own={plan.own} onOwnMark={plan.pickMark} onOwnRoute={plan.pickRoute} onMove={(k, p) => plan.saveMark({ ...k, ...p })} onPick={plan.mode ? p => plan.pick(p) : undefined} link={plan.a && plan.b ? [plan.a, plan.b] : null} panel={plan.open && <PlanCard plan={plan} />} />
    {routes.length > 0 && <section><h2>Tempo de cada rota</h2><table className="boletim"><thead><tr>{['Rota', 'Distância', 'A pé', 'De carro'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{routes.map(r => { const m = routeMeters(r.points, plan.ext); return <tr key={r.id}><th scope="row">{r.name || 'Rota sem nome'}<small>{ROUTE_KINDS[r.kind].name}</small></th><td>{dist(m)}</td><td>{clock(m / FOOT_MS)}</td><td>{clock(m / CAR_MS)}</td></tr> })}</tbody></table></section>}
    <MineList plan={plan} onSee={p => setFocus({ x: p.x, y: p.y, n: Date.now() })} /></>
}

/* Simulador de zona */
interface Sim { i: number; white: Circle; blue: Circle | null }
function ZoneSim({ d }: { d: SimData }) {
  const { byId, list } = useStore(), maps = useMaps(m => m.data.group === 'rotacao' && m.data.extentCm > 700000), mode = (byId.get('guia/zona-azul')?.data as GuideData | undefined)?.zones?.ranqueada
  const [id, setId] = useState(lastMap), map = maps.find(m => m.id === id) ?? maps[0], side = map.data.extentCm / 100
  const first = (): Sim[] => [{ i: 0, white: { x: .5, y: .5, r: 2000 }, blue: null }], [past, setPast] = useState(first), z = past[past.length - 1]
  const [you, setYou] = useState<Pt>({ x: .2, y: .33 }), [move, setMove] = useState<'voce' | 'circulo'>('voce'), [t, setT] = useState(0), [detour, setDetour] = useState(1.2), [car, setCar] = useState(d.car), [fit, setFit] = useState<(Circle & { n: number }) | null>(null)
  const top = Math.max(...(list('vehicle') as Entry<VehicleData>[]).map(v => v.data.speedLand ?? 0))
  const last = z.i === d.shrink.length - 1, odds = useMemo(() => last ? null : stayOdds(z.white, d.shrink[z.i + 1], you, side), [z, you, side])
  const circles = useMemo(() => [...(z.blue ? [{ ...z.blue, kind: 'azul' as const }] : []), { ...z.white, kind: 'branca' as const }], [z]), marks = useMemo<Mark[]>(() => [{ id: 'eu', ...you, kind: 'aviao', label: '', title: 'Você' }], [you])
  if (!mode) return <p className="vazio">Os tempos da zona não estão na base.</p>
  const p = simPhase(mode, d, z.i), end = p.wait + p.shrink, r = run({ ...p, blue: z.blue, white: z.white }, you, t, d.foot, detour, side), carNeed = r.meters / (car / 3.6)
  const reset = () => { setPast(first()); setT(0); setMove('voce'); setFit({ x: .5, y: .5, r: side / 2, n: Date.now() }) }
  const next = () => { const white = nextCircle(z.white, d.shrink[z.i + 1], side), blue = z.white; setPast([...past, { i: z.i + 1, white, blue }]); setT(0); setMove('voce'); setFit({ ...blue, n: Date.now() }) }
  const again = () => setPast([...past.slice(0, -1), { ...z, white: nextCircle(z.blue!, d.shrink[z.i], side) }])
  const back = () => { const n = past.slice(0, -1), b = n[n.length - 1]; setPast(n); setT(0); setFit(b.blue ? { ...b.blue, n: Date.now() } : { x: .5, y: .5, r: side / 2, n: Date.now() }) }
  return <section className="mapa-vista simulador" aria-label="Simular a zona"><MapPick maps={maps} value={map.id} set={x => { lastMap = x; setId(x); setPast(first()); setT(0) }} />
    <div className="partida-corpo"><MapViewer map={map} focus={null} marks={marks} circles={circles} fit={fit} onPick={q => move === 'voce' ? setYou(q) : setPast([{ ...z, white: { ...z.white, ...q } }])}>{move === 'voce' ? 'Clique onde você está.' : 'Clique no centro do círculo branco.'}</MapViewer>
      <div className="sim-lado"><h2>Fase {z.i + 1} de {d.shrink.length}</h2>
        {z.i === 0 && <><Pick label="O clique no mapa muda" value={move} options={[['voce', 'Você'], ['circulo', 'O círculo']]} set={setMove} /><label className="campo"><span>Raio do círculo branco: {dist(z.white.r)}</span><input type="range" aria-label="Raio do círculo branco" min={800} max={3500} step={50} value={z.white.r} onChange={e => setPast([{ ...z, white: { ...z.white, r: +e.target.value } }])} /></label></>}
        <label className="campo"><span>{t < p.wait ? `Zona parada. Fecha em ${clock(p.wait - t)}.` : t < end ? `Zona fechando. Para em ${clock(end - t)}.` : 'A zona parou.'}</span><input type="range" aria-label="Momento da fase" aria-valuetext={clock(t)} min={0} max={end} step={5} value={t} onChange={e => setT(+e.target.value)} /></label>
        <p className={'veredito ' + (r.meters === 0 ? 'ideal' : r.spare < 0 ? 'longe' : '')} role="status">{r.meters === 0 ? 'Você está dentro do círculo branco.' : r.spare < 0 ? <>Faltam {dist(r.meters)}. A pé, você chega <b>{clock(-r.spare)}</b> depois de a zona parar.</> : <>Faltam {dist(r.meters)}. A pé são {clock(r.need)}, com <b>{clock(r.spare)}</b> de folga.</>}</p>
        {r.meters > 0 && <dl className="dados"><dt>De carro</dt><dd>{clock(carNeed)}</dd>{r.latest !== null && <><dt>Sair até</dt><dd>{clock(r.latest)} da fase</dd></>}<dt>No azul, a pé</dt><dd>{z.blue ? r.inBlue ? `${clock(r.inBlue)}, pelo menos ${Math.round(r.damage)} de dano` : 'não entra' : 'fase 1 não calcula'}</dd></dl>}
        {odds !== null && <p>Em <b>{Math.round(odds * 100)}%</b> de 2.000 sorteios, o seu lugar ficou dentro do próximo círculo.</p>}
        <details><summary>Ajustar o caminho</summary><label className="campo"><span>Desvio do caminho: {Math.round((detour - 1) * 100)}% a mais que a linha reta</span><input type="range" aria-label="Desvio do caminho" min={1} max={2} step={.05} value={detour} onChange={e => setDetour(+e.target.value)} /></label><label className="campo"><span>Média do carro: {car} km/h</span><input type="range" aria-label="Velocidade média do carro" min={20} max={top || 150} step={5} value={car} onChange={e => setCar(+e.target.value)} /></label></details>
        <div className="acoes"><button className="btn forte" disabled={last} onClick={next}><Dices size={16} aria-hidden />Sortear a fase {Math.min(z.i + 2, d.shrink.length)}</button>{z.blue && <button className="btn" onClick={again}><RotateCcw size={16} aria-hidden />Sortear de novo</button>}{past.length > 1 && <><button className="btn" onClick={back}><Undo2 size={16} aria-hidden />Fase anterior</button><button className="btn" onClick={reset}>Recomeçar</button></>}</div></div></div>
    <section><h2>O que dá para fazer</h2><ul className="decisoes">{options(r, odds, z.i + 1, carNeed).map(o => <li key={o.name} className={o.best ? 'melhor' : ''}><h3>{o.name}{o.best && <small>combina com estes números</small>}</h3><p><Plus size={15} aria-label="A favor" />{o.plus}</p><p><Minus size={15} aria-label="Contra" />{o.minus}</p></li>)}</ul></section>
  </section>
}
