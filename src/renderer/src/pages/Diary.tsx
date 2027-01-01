import { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Entry, MapData, ZoneMode } from '../../../shared/types'
import { MATCH_KINDS, MAX_MOMENTS, MAX_TIME, MOMENT_KINDS, parseTime, phaseAt, summary, VERDICTS, type MatchKind, type MatchLog, type Moment, type MomentKind, type Tally, type Verdict } from '../../../shared/diary'
import { gamePoints, LOBBY } from '../../../shared/points'
import { clock, zoneLegs } from '../../../shared/zone'
import { Field } from '../components/MapPlan'
import { MapViewer, type Mark } from '../components/MapViewer'
import { useStore } from '../lib/store'
import { go } from '../lib/router'
import { fmtDay, plural } from '../lib/format'
import { Filter } from './Tables'

const newId = () => crypto.randomUUID()
const n1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const EIGHT = 800000
function useZones() {
  const { byId } = useStore(), zones = (byId.get('guia/zona-azul')?.data.zones ?? {}) as Record<string, ZoneMode>
  /** Os tempos oficiais valem para os mapas de 8 × 8 km. */
  return { zones, timed: (map: string) => ((byId.get('mapa/' + map) as Entry<MapData> | undefined)?.data.extentCm ?? 0) >= EIGHT }
}
const mapName = (byId: Map<string, Entry>, m: string) => byId.get('mapa/' + m)?.title ?? m
const titleOf = (m: MatchLog, byId: Map<string, Entry>) => m.title || `${MATCH_KINDS[m.kind]} em ${mapName(byId, m.map)}`

export function DiaryTab({ id }: { id?: string }) {
  const { user, byId, act, rotation } = useStore(), [f, setF] = useState('todas')
  const open = id && user.matches.find(m => m.id === id)
  if (id) return open ? <MatchPage m={open} /> : <div className="fatal"><h1>Esta partida não está no diário</h1><button className="btn" onClick={() => go('competitivo/diario')}>Ver o diário</button></div>
  const rows = user.matches.filter(m => f === 'todas' || m.kind === f).sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))
  const create = async () => { const last = user.matches.at(-1), m: MatchLog = { id: newId(), at: new Date().toISOString(), date: today(), title: '', map: last?.map ?? rotation?.ranked[0] ?? 'erangel', mode: last?.mode ?? 'ranqueada', kind: f === 'todas' ? last?.kind ?? 'minha' : f as MatchKind, team: '', place: null, kills: null, lesson: '', moments: [] }; await act(window.atlas.saveMatch(m)); go('competitivo/diario/' + m.id) }
  return <><div className="diario-topo"><button className="btn forte" onClick={create}><Plus size={17} aria-hidden />Registrar partida</button>{user.matches.length > 0 && <Filter value={f} set={setF} options={[['todas', 'Todas'], ...Object.entries(MATCH_KINDS)]} />}</div>
    {!user.matches.length ? <p className="vazio">Guarde uma partida sua, uma scrim ou uma oficial que você assistiu. Marque os momentos no mapa e o Atlas mostra em que fase e em que decisão os erros se repetem.</p>
      : rows.length ? <><Summary rows={rows} /><section className="partidas"><h2>Partidas</h2><ul>{rows.map(m => { const pts = m.place && m.place <= LOBBY && m.kills !== null ? gamePoints({ place: m.place, kills: m.kills }) : null, bad = m.moments.filter(k => k.verdict === 'ruim').length
        return <li key={m.id}><button onClick={() => go('competitivo/diario/' + m.id)}><span><b>{titleOf(m, byId)}</b><small>{[fmtDay(m.date), mapName(byId, m.map), m.team].filter(Boolean).join(', ')}</small></span><small>{plural(m.moments.length, 'momento', 'momentos')}{bad > 0 && `, ${plural(bad, 'erro', 'erros')}`}</small><span className="ultimo">{m.place ? <><b>{m.place}º</b><small>{pts === null ? 'Sem abates' : plural(pts, 'ponto', 'pontos')}</small></> : <small>Sem resultado</small>}</span></button></li> })}</ul></section></>
        : <p className="vazio">Nenhuma partida deste tipo ainda.</p>}</>
}
function Bars({ title, rows, name }: { title: string; rows: Tally[]; name: (k: string) => string }) {
  const top = Math.max(1, ...rows.map(r => r.boa + r.ruim + r.duvida))
  return <div><h3>{title}</h3><ul className="acertos">{rows.map(r => <li key={r.key}><span>{name(r.key)}</span><div role="img" aria-label={`${plural(r.boa, 'boa', 'boas')}, ${plural(r.ruim, 'erro', 'erros')}, ${r.duvida} em dúvida`}>{(['ruim', 'duvida', 'boa'] as const).map(v => r[v] > 0 && <i key={v} className={'v-' + v} style={{ width: r[v] / top * 100 + '%' }}>{r[v]}</i>)}</div></li>)}</ul></div>
}
function Summary({ rows }: { rows: MatchLog[] }) {
  const { zones, timed } = useZones(), s = summary(rows, zones, timed), moments = rows.reduce((n, m) => n + m.moments.length, 0), worst = s.byKind.find(k => k.ruim >= 2)
  if (!s.scored && !moments) return null
  return <section className="balanco"><h2>O que as partidas mostram</h2>
    {s.scored > 0 && <table className="boletim"><thead><tr><th scope="col">Em {plural(s.scored, 'partida', 'partidas')} com resultado</th><th scope="col">Aqui</th><th scope="col">Campeões de 2026</th></tr></thead><tbody>
      <tr><th scope="row">Lugar médio</th><td>{n1(s.place)}º</td><td>6,4º</td></tr><tr><th scope="row">Entre os 8 primeiros</th><td>{Math.round(s.top8 * 100)}%</td><td>67%</td></tr>
      <tr><th scope="row">Pontos por partida</th><td>{n1(s.points)}</td><td>sem dado</td></tr><tr><th scope="row">Partidas zeradas</th><td>{s.zero}</td><td>no máximo 2 por final</td></tr></tbody></table>}
    {s.scored > 0 && <p className="legenda">Referência: 16 campeões de finais oficiais, em lobbies de 16 equipes. Serve de direção, porque o nível do lobby é outro. {s.scored < 10 && 'Com menos de 10 partidas, a sua média ainda oscila muito.'}</p>}
    {moments > 0 && <><div className="duas-barras"><Bars title="Por tipo de decisão" rows={s.byKind} name={k => MOMENT_KINDS[k as MomentKind]} />{s.byPhase.length > 0 && <Bars title="Por fase da zona" rows={s.byPhase} name={k => k === '0' ? 'Antes do círculo' : `Fase ${k}`} />}</div>
      <p className="legenda chaves"><i className="k-ruim" />erros <i className="k-duvida" />em dúvida <i className="k-boa" />boas decisões</p>
      {worst && <p className="veredito">Onde mais se erra: <b>{MOMENT_KINDS[worst.key as MomentKind]}</b>, com {worst.ruim} erros. É um bom objetivo para o próximo treino.</p>}</>}</section>
}
function Time({ value, onSave }: { value: number; onSave: (t: number) => void }) {
  const [v, set] = useState(clock(value)), t = parseTime(v)
  useEffect(() => { if (parseTime(v) !== value) set(clock(value)) }, [value])
  return <label className="campo tempo"><span>Tempo de partida</span><input type="text" value={v} aria-invalid={t === null} onChange={e => { set(e.target.value); const x = parseTime(e.target.value); if (x !== null) onSave(x) }} onBlur={() => set(clock(value))} />{t === null && <small role="alert">Use minuto e segundo, como 12:30, até {MAX_TIME / 60} min.</small>}</label>
}
function MatchPage({ m }: { m: MatchLog }) {
  const { byId, list, act, toast } = useStore(), { zones, timed } = useZones(), map = byId.get('mapa/' + m.map) as Entry<MapData> | undefined
  const [sel, setSel] = useState<string | null>(null), [focus, setFocus] = useState<{ x: number; y: number; n: number } | null>(null), cur = m.moments.find(k => k.id === sel)
  const maps = (list('map') as Entry<MapData>[]).filter(x => x.data.group === 'rotacao' || x.data.slug === m.map), zone = timed(m.map) ? zones[m.mode] : undefined, legs = zone ? zoneLegs(zone) : [], end = legs.at(-1)?.to ?? MAX_TIME
  const save = (p: Partial<MatchLog>) => act(window.atlas.saveMatch({ ...m, ...p })), change = (k: Moment, p: Partial<Moment>) => save({ moments: m.moments.map(x => x.id === k.id ? { ...x, ...p } : x) })
  const add = (p?: { x: number; y: number }) => {
    if (m.moments.length >= MAX_MOMENTS) return toast(`Uma partida guarda até ${MAX_MOMENTS} momentos.`, true)
    const k: Moment = { id: newId(), t: Math.min(MAX_TIME, m.moments.length ? m.moments.at(-1)!.t + 60 : 60), kind: m.moments.length ? 'rotacao' : 'pouso', verdict: 'boa', text: '', x: p?.x ?? null, y: p?.y ?? null }
    save({ moments: [...m.moments, k] }); setSel(k.id)
  }
  const drop = (k: Moment) => { save({ moments: m.moments.filter(x => x.id !== k.id) }); if (sel === k.id) setSel(null); toast('Momento apagado.', false, () => act(window.atlas.saveMatch(m))) }
  const see = (k: Moment) => { setSel(k.id); if (k.x !== null && k.y !== null) setFocus({ x: k.x, y: k.y, n: Date.now() }) }
  const when = (t: number) => { if (!zone) return ''; const l = phaseAt(zone, t); return l.kind === 'inicio' ? 'Antes do círculo' : `Fase ${l.phase}, zona ${t >= end ? 'no fim' : l.kind === 'espera' ? 'parada' : 'fechando'}` }
  const pinned = m.moments.filter((k): k is Moment & { x: number; y: number } => k.x !== null && k.y !== null)
  const marks = useMemo<Mark[]>(() => pinned.map(k => ({ id: k.id, x: k.x, y: k.y, kind: k.id === sel ? 'momento-atual' : `momento-${k.verdict}`, label: String(m.moments.indexOf(k) + 1), title: `${clock(k.t)}, ${MOMENT_KINDS[k.kind]}` })), [m.moments, sel])
  const own = useMemo(() => ({ marks: [], sel: null, busy: true, routes: pinned.length > 1 ? [{ id: 'caminho', map: m.map, kind: 'pe' as const, name: '', note: '', at: m.at, points: pinned.map(k => ({ x: k.x, y: k.y })) }] : [] }), [m.moments])
  const chips = <T extends string>(label: string, all: Record<T, string>, v: T, set: (v: T) => void) => <div className="opcao" role="group" aria-label={label}><span>{label}</span><div>{(Object.entries(all) as [T, string][]).map(([k, n]) => <button key={k} className="chip" aria-pressed={k === v} onClick={() => set(k)}>{n}</button>)}</div></div>
  const num = (label: string, v: number | null, max: number, min: number, key: 'place' | 'kills') => <label className="campo curto"><span>{label}</span><input type="text" inputMode="numeric" value={v ?? ''} placeholder="?" onChange={e => { const d = e.target.value.replace(/\D/g, ''), n = d === '' ? null : Math.min(max, +d); save({ [key]: n !== null && n < min ? null : n }) }} /></label>
  const pts = m.place !== null && m.place <= LOBBY && m.kills !== null ? gamePoints({ place: m.place, kills: m.kills }) : null
  return <article className="partida"><header className="cabeca"><div><h1>{titleOf(m, byId)}</h1><p>{fmtDay(m.date)}. {plural(m.moments.length, 'momento', 'momentos')}{pts !== null && `, ${plural(pts, 'ponto', 'pontos')} na tabela oficial`}.</p></div>
      <button className="btn" onClick={() => { act(window.atlas.deleteMatch(m.id)); go('competitivo/diario'); toast('Partida apagada.', false, () => act(window.atlas.saveMatch(m))) }}><Trash2 size={16} aria-hidden />Apagar</button></header>
    <section className="partida-dados"><Field label="Nome" value={m.title} max={80} onSave={title => save({ title })} /><Field label={m.kind === 'pro' ? 'Equipe observada' : 'Equipe'} value={m.team} max={60} onSave={team => save({ team })} />
      <label className="campo"><span>Data</span><input type="date" value={m.date} onChange={e => e.target.value && save({ date: e.target.value })} /></label>
      <label className="campo"><span>Mapa</span><select value={m.map} onChange={e => { const map = e.target.value, old = m; save({ map, moments: m.moments.map(k => ({ ...k, x: null, y: null })) }); setFocus(null); if (pinned.length) toast('Os pontos do mapa anterior foram tirados.', false, () => act(window.atlas.saveMatch(old))) }}>{maps.map(x => <option key={x.id} value={x.data.slug}>{x.title}</option>)}</select></label>
      <label className="campo"><span>Tipo</span><select value={m.kind} onChange={e => save({ kind: e.target.value as MatchKind })}>{Object.entries(MATCH_KINDS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label className="campo"><span>Tempos da zona</span><select value={m.mode} onChange={e => save({ mode: e.target.value as MatchLog['mode'] })}><option value="ranqueada">Ranqueada e esports</option><option value="normal">Normal</option></select></label>
      {num('Lugar', m.place, 100, 1, 'place')}{num('Abates', m.kills, 100, 0, 'kills')}</section>
    <section className="linha-tempo"><h2>Linha do tempo</h2>
      {zone ? <div className="zona-linha"><div className="zona-faixa" aria-hidden>{legs.map(l => <i key={l.phase + l.kind} className={l.kind} style={{ flexGrow: l.to - l.from }}>{l.kind === 'espera' && l.to - l.from >= 30 && l.phase}</i>)}</div></div> : <div className="faixa-lisa" aria-hidden />}
      <div className="pinos">{m.moments.map((k, i) => <button key={k.id} className={'v-' + k.verdict} aria-pressed={k.id === sel} aria-label={`Momento ${i + 1}, ${clock(k.t)}, ${MOMENT_KINDS[k.kind]}`} title={`${clock(k.t)}, ${MOMENT_KINDS[k.kind]}`} style={{ left: Math.min(100, k.t / end * 100) + '%' }} onClick={() => see(k)}>{i + 1}</button>)}</div>
      {zone ? <p className="legenda">Os números na faixa são as fases oficiais da zona. Listrado é zona fechando.</p> : <p className="legenda">O Atlas não tem os tempos da zona deste mapa, então a faixa não mostra fases.</p>}</section>
    <div className="partida-corpo">{map ? <MapViewer map={map} marks={marks} own={own} focus={focus} onMark={k => setSel(k.id)} onPick={p => cur ? change(cur, p) : add(p)}><p className="pedido">{cur ? `Clique no mapa para colocar o momento ${m.moments.indexOf(cur) + 1}.` : 'Clique no mapa para criar um momento ali.'}</p></MapViewer> : <p className="vazio">O mapa desta partida não está na base.</p>}
      <div className="momentos"><button className="btn" onClick={() => add()}><Plus size={16} aria-hidden />Novo momento</button>
        <ol>{m.moments.map((k, i) => <li key={k.id} className={k.id === sel ? 'aberto' : ''}><button className={'v-' + k.verdict} aria-expanded={k.id === sel} onClick={() => k.id === sel ? setSel(null) : see(k)}><i>{i + 1}</i><span><b>{clock(k.t)} {MOMENT_KINDS[k.kind]}</b><small>{[when(k.t), k.x === null && 'sem lugar no mapa'].filter(Boolean).join(', ')}</small>{k.text && k.id !== sel && <span>{k.text}</span>}</span></button>
          {k.id === sel && <div className="momento"><Time key={k.id} value={k.t} onSave={t => change(k, { t })} />{chips<MomentKind>('O que foi', MOMENT_KINDS, k.kind, kind => change(k, { kind }))}{chips<Verdict>('Como você avalia', VERDICTS, k.verdict, verdict => change(k, { verdict }))}
            <Field label="O que aconteceu e por quê" value={k.text} max={500} area onSave={text => change(k, { text })} /><div className="acoes"><button className="btn" onClick={() => setSel(null)}>Pronto</button><button className="btn" onClick={() => drop(k)}>Apagar momento</button></div></div>}</li>)}</ol></div></div>
    <section className="licao"><Field label="O que levar para a próxima" value={m.lesson} max={1000} area onSave={lesson => save({ lesson })} /></section>
    <button className="btn voltar-diario" onClick={() => go('competitivo/diario')}>Ver o diário</button></article>
}
