import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Minus, Pause, Play, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import type { Entry, UserState } from '../../../shared/types'
import { buildExam, buildPlan, DAYS, goalOf, GOAL_NAMES, itemDone, MAX_SKILLS, MINUTES, ofDrill, PLAN_LEVELS, planState, report, type Drill, type DrillData, type TrainPlan, type TrainResult } from '../../../shared/training'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { fmtMoment, plural } from '../lib/format'
import { Filter } from './Tables'

export const WHERE: Record<DrillData['where'], string> = { treino: 'Modo de treino', partida: 'Durante partidas', atlas: 'Aqui no Atlas' }
const KIND = { medir: 'Medição', treinar: 'Treino', avaliar: 'Avaliação final' }
const newId = () => crypto.randomUUID()
const n1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const activePlan = (u: UserState) => [...u.plans].reverse().find(p => !p.closed)
const lessonsDone = (u: UserState) => new Set(u.progress.map(p => p.entryId))
export const length = (e: Entry) => e.data.minutes ? `${e.data.minutes} min` : e.type === 'drill' ? WHERE[e.data.where as DrillData['where']] : ''

const stateOf = (p: TrainPlan, u: UserState, byId: Map<string, Entry>) => planState(p, u.results, lessonsDone(u), i => byId.get(i)?.data.where === 'partida')
/** Resultado novo entra na sessão aberta do plano quando ela pede este exercício. */
function useSlot(id: string) {
  const { user, byId } = useStore(), p = activePlan(user), session = p && stateOf(p, user, byId).slot(id)
  return p && typeof session === 'number' ? { plan: p.id, session } : null
}

/** Um som curto, porque quem treina está olhando para o jogo. */
function beep() {
  const c = new AudioContext(), t = c.currentTime
  for (const [i, f] of [660, 880].entries()) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t + i * .22); g.gain.exponentialRampToValueAtTime(.16, t + i * .22 + .02); g.gain.exponentialRampToValueAtTime(.0001, t + i * .22 + .2); o.connect(g).connect(c.destination); o.start(t + i * .22); o.stop(t + i * .22 + .21) }
  setTimeout(() => c.close(), 800)
}
function Timer({ minutes }: { minutes: number }) {
  const all = minutes * 60, [left, setLeft] = useState(all), [end, setEnd] = useState<number | null>(null)
  useEffect(() => { if (end === null) return; const t = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s) { setEnd(null); beep() } }, 200); return () => clearInterval(t) }, [end])
  const run = end !== null
  return <div className="relogio"><output aria-label="Tempo restante">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</output><div className="regua"><i style={{ width: left / all * 100 + '%' }} /></div>
    <button className="btn" onClick={() => run ? setEnd(null) : setEnd(Date.now() + (left || all) * 1000)}>{run ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{run ? 'Pausar' : left && left < all ? 'Continuar' : 'Começar o tempo'}</button>
    {left < all && <button className="btn" onClick={() => { setEnd(null); setLeft(all) }}><RotateCcw size={16} aria-hidden />Zerar</button>}</div>
}

function Chart({ d, results }: { d: DrillData; results: TrainResult[] }) {
  const v = results.slice(-20), W = 640, H = 210, L = 38, R = 92, top = Math.max(1, d.goals ? Math.min(d.max, Math.max(d.less ? d.goals[0] * 1.5 : d.max, ...v.map(r => r.value))) : Math.max(...v.map(r => r.value)) * 1.25)
  const x = (i: number) => v.length === 1 ? L + 20 : L + 12 + i * (W - L - R - 24) / (v.length - 1), y = (n: number) => 14 + (1 - n / top) * (H - 34)
  return <svg className="evolucao" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Resultados, do mais antigo ao mais novo: ${v.map(r => r.value).join(', ')}`}>
    <path className="eixo" d={`M${L} ${y(0)}H${W - R}`} /><text x={L - 8} y={y(0) + 4} textAnchor="end">0</text>
    {d.goals ? d.goals.map((g, i) => <g key={g}><path className="meta" d={`M${L} ${y(g)}H${W - R}`} /><text x={L - 8} y={y(g) + 4} textAnchor="end">{g}</text><text x={W - R + 8} y={y(g) + 4}>{GOAL_NAMES[i]}</text></g>) : <text x={L - 8} y={y(Math.max(...v.map(r => r.value))) + 4} textAnchor="end">{Math.max(...v.map(r => r.value))}</text>}
    {v.length > 1 && <path className="linha" d={'M' + v.map((r, i) => `${x(i)} ${y(r.value)}`).join('L')} />}
    {v.map((r, i) => <circle key={r.id} cx={x(i)} cy={y(r.value)} r="5"><title>{r.value} em {fmtMoment(r.at)}</title></circle>)}</svg>
}
function GoalLine({ d, results }: { d: DrillData; results: TrainResult[] }) {
  const g = goalOf(d, results), last = results.at(-1)
  if (!last) return <p className="veredito">{d.goals ? <>Primeira meta: <b>{d.less ? 'no máximo ' : ''}{d.goals[0]}</b> {d.unit}, em dois resultados seguidos.</> : 'Anote o primeiro resultado. Ele vira a sua base.'}</p>
  if (g.next === null) return <p className="veredito">Você passou pelas três metas. Aumente a dificuldade ou troque de exercício.</p>
  return <p className="veredito">{g.reached > 0 && <>Meta {GOAL_NAMES[g.reached - 1]} alcançada. </>}Próxima{d.goals ? `, ${g.name}` : ''}: <b>{d.less ? 'no máximo ' : ''}{g.next}</b> {d.unit}{d.goals ? ', em dois resultados seguidos.' : `, ${g.name}.`}</p>
}
function Results({ d, results }: { d: DrillData; results: TrainResult[] }) {
  const { act, toast } = useStore(), [all, setAll] = useState(false)
  if (!results.length) return null
  const rows = [...results].reverse()
  return <section className="resultados"><h2>Sua evolução</h2><Chart d={d} results={results} />
    <ul>{(all ? rows : rows.slice(0, 5)).map(r => <li key={r.id}><b>{r.value}</b><span>{fmtMoment(r.at)}{r.note && <small>{r.note}</small>}</span><button aria-label={`Apagar resultado ${r.value}`} title="Apagar" onClick={() => { act(window.atlas.deleteResult(r.id)); toast('Resultado apagado.', false, () => act(window.atlas.saveResult(r))) }}><Trash2 size={16} aria-hidden /></button></li>)}</ul>
    {rows.length > 5 && <button className="link" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Ver os ${rows.length} resultados`}</button>}</section>
}
function Slot({ slot }: { slot: { session: number } | null }) { return slot && <p className="legenda">Conta na sessão {slot.session + 1} do seu plano.</p> }
function BackToPlan({ show }: { show: boolean }) { return show ? <button className="btn" onClick={() => go('academia/plano')}>Voltar ao plano</button> : null }

export function DrillView({ e }: { e: Drill }) {
  const { user, act, toast } = useStore(), d = e.data, results = ofDrill(user.results, e.id), slot = useSlot(e.id)
  const [value, setValue] = useState(''), [note, setNote] = useState(''), n = value === '' ? NaN : +value, ok = Number.isInteger(n) && n >= 0 && n <= d.max
  if (d.exam) return <Exam e={e} />
  const step = (k: number) => setValue(String(Math.max(0, Math.min(d.max, (ok ? n : results.at(-1)?.value ?? 0) + k))))
  const save = () => { if (!ok) return; act(window.atlas.saveResult({ id: newId(), drill: e.id, value: n, note: note.trim(), at: new Date().toISOString(), plan: slot?.plan ?? null, session: slot?.session ?? null })); setValue(''); setNote(''); toast('Resultado anotado.') }
  return <><section className="anotar"><div className="onde-treina"><span>{WHERE[d.where]}</span>{d.minutes > 0 && <Timer minutes={d.minutes} />}</div>
    <form onSubmit={x => { x.preventDefault(); save() }}><h2>Anotar resultado</h2><GoalLine d={d} results={results} />
      <div className="placar"><button type="button" aria-label="Menos um" onClick={() => step(-1)}><Minus size={18} aria-hidden /></button><input aria-label={`Resultado: ${d.unit}`} inputMode="numeric" value={value} placeholder="0" onChange={x => setValue(x.target.value.replace(/\D/g, '').slice(0, 4))} /><button type="button" aria-label="Mais um" onClick={() => step(1)}><Plus size={18} aria-hidden /></button><span>{d.unit}</span></div>
      {value !== '' && !ok && <p className="veredito longe" role="alert">O máximo deste exercício é {d.max}.</p>}
      <input className="obs-treino" aria-label="Observação" placeholder="Arma, sensibilidade ou o que atrapalhou" maxLength={300} value={note} onChange={x => setNote(x.target.value)} />
      <div className="acoes"><button className="btn forte" disabled={!ok}>Anotar</button><BackToPlan show={!!activePlan(user)} /></div><Slot slot={slot} /></form></section>
    <Results d={d} results={results} /></>
}
function Exam({ e }: { e: Drill }) {
  const { user, act, skills, situations, byId } = useStore(), slot = useSlot(e.id), plan = activePlan(user)
  const [about, setAbout] = useState(plan && slot ? 'plano' : 'tudo'), [qs, setQs] = useState<ReturnType<typeof buildExam> | null>(null), [i, setI] = useState(0), [picks, setPicks] = useState<number[]>([])
  const results = ofDrill(user.results, e.id), saved = useRef(false)
  const start = () => { saved.current = false; setPicks([]); setI(0); setQs(buildExam(about === 'plano' ? plan!.skills : about === 'tudo' ? [] : [about], skills, situations, byId)) }
  if (!qs) return <><section className="prova-inicio"><h2>Sobre o quê?</h2><Filter value={about} set={setAbout} options={[...(plan ? [['plano', 'Meu plano'] as [string, string]] : []), ['tudo', 'Tudo'], ...skills.map(s => [s.id, s.name] as [string, string])]} />
    <GoalLine d={e.data} results={results} /><div className="acoes"><button className="btn forte" onClick={start}>Começar a prova</button><BackToPlan show={!!plan} /></div><Slot slot={slot} /></section><Results d={e.data} results={results} /></>
  const right = picks.filter((p, k) => p === qs[k].answer).length
  if (i >= qs.length) return <><section className="prova-fim"><h2>{right} de {qs.length}</h2><p>{right === qs.length ? 'Tudo certo. Na próxima, escolha um assunto em que você tem dúvida.' : 'Leia as páginas abaixo antes de refazer, de preferência em outro dia.'}</p>
    <ul>{qs.map((q, k) => picks[k] !== q.answer && <li key={q.q}><p>{q.q}</p><b>{q.options[q.answer]}</b><p>{q.why}</p>{byId.get(q.from) && <button className="link" onClick={() => go(entryPath(byId.get(q.from)!))}>Abrir {byId.get(q.from)!.title}</button>}</li>)}</ul>
    <div className="acoes"><button className="btn" onClick={() => setQs(null)}>Fazer outra</button><BackToPlan show={!!plan} /></div></section><Results d={e.data} results={results} /></>
  const q = qs[i], pick = picks[i]
  const next = () => {
    if (i === qs.length - 1 && !saved.current) { saved.current = true; act(window.atlas.saveResult({ id: newId(), drill: e.id, value: right, note: about === 'tudo' ? 'Tudo' : about === 'plano' ? plan!.skills.map(s => skills.find(k => k.id === s)?.name ?? s).join(', ') : skills.find(s => s.id === about)!.name, at: new Date().toISOString(), plan: slot?.plan ?? null, session: slot?.session ?? null })) }
    setI(i + 1)
  }
  return <section className="situacao"><div className="regua" aria-hidden><i style={{ width: i / qs.length * 100 + '%' }} /></div><small>Situação {i + 1} de {qs.length}</small><h2>{q.q}</h2>
    <div className="respostas">{q.options.map((o, k) => <button key={o} disabled={pick !== undefined} className={pick === undefined ? '' : k === q.answer ? 'certa' : k === pick ? 'errada' : ''} onClick={() => setPicks([...picks, k])}>{pick !== undefined && k === q.answer && <Check size={17} aria-label="Correta" />}{pick === k && k !== q.answer && <X size={17} aria-label="Incorreta" />}{o}</button>)}</div>
    {pick !== undefined && <><p role="status">{q.why}</p><button className="btn forte" autoFocus onClick={next}>{i === qs.length - 1 ? 'Ver resultado' : 'Próxima'}</button></>}</section>
}

function Builder({ start }: { start?: string[] }) {
  const { skills, user, byId, act } = useStore()
  const [sel, setSel] = useState<string[]>(start ?? []), [days, setDays] = useState(3), [minutes, setMinutes] = useState(25), [level, setLevel] = useState(user.settings.level)
  const sessions = useMemo(() => buildPlan({ skills: sel, days, minutes, level: PLAN_LEVELS.indexOf(level) + 1 }, skills, byId, lessonsDone(user)), [sel, days, minutes, level, skills, byId, user.progress])
  const count = (t: string) => new Set(sessions.flatMap(s => s.items).filter(i => i.startsWith(t))).size
  const pick = <T extends string | number>(label: string, value: T, options: [T, string][], set: (v: T) => void) => <div className="opcao" role="group" aria-label={label}><span>{label}</span><div>{options.map(([v, n]) => <button key={v} className="chip" aria-pressed={v === value} onClick={() => set(v)}>{n}</button>)}</div></div>
  const create = async () => { await act(window.atlas.saveSettings({ level })); act(window.atlas.savePlan({ id: newId(), at: new Date().toISOString(), skills: sel, days, minutes, sessions, skipped: [], closed: null })) }
  return <section className="montar"><h2>O que mais derruba você?</h2><p>Escolha até {MAX_SKILLS}. O primeiro da lista ganha a primeira aula.</p>
    <ul className="dificuldades">{skills.map(s => { const n = sel.indexOf(s.id); return <li key={s.id}><button aria-pressed={n >= 0} disabled={n < 0 && sel.length >= MAX_SKILLS} onClick={() => setSel(n >= 0 ? sel.filter(x => x !== s.id) : [...sel, s.id])}><i>{n >= 0 ? n + 1 : ''}</i><span><b>{s.name}</b><small>{s.goal}</small></span></button></li> })}</ul>
    <div className="ritmo">{pick('Sessões por semana', days, DAYS.map(d => [d, String(d)]), setDays)}{pick('Minutos por sessão', minutes, MINUTES.map(m => [m, String(m)]), setMinutes)}{pick('Seu nível', level, [['iniciante', 'Iniciante'], ['intermediario', 'Intermediário'], ['avancado', 'Avançado'], ['competitivo', 'Competitivo']], setLevel)}</div>
    {sel.length > 0 && <p className="veredito">{sessions.length} sessões em 4 semanas, com {plural(count('treino/'), 'exercício', 'exercícios')} e {plural(count('aula/'), 'aula', 'aulas')}. A primeira medição e a avaliação final usam os mesmos testes, para você comparar.</p>}
    <button className="btn forte" disabled={!sel.length} onClick={create}>Criar plano</button></section>
}
function Report({ p }: { p: TrainPlan }) {
  const { user, byId } = useStore(), rows = report(p, user.results, byId), V = { subiu: 'Melhorou', caiu: 'Piorou', igual: 'Igual', falta: 'Falta medir' }
  return <table className="boletim"><thead><tr><th scope="col">Teste</th><th scope="col">Começo</th><th scope="col">Fim</th><th scope="col">Resultado</th></tr></thead><tbody>{rows.map(r => { const e = byId.get(r.id); return <tr key={r.id}><th scope="row">{e ? <button className="link" onClick={() => go(entryPath(e))}>{e.title}</button> : r.id}{e && <small>{e.data.unit}{e.data.less && ', menos é melhor'}</small>}</th><td>{r.from ?? 'sem dado'}</td><td>{r.to ?? 'sem dado'}</td><td className={'v-' + r.verdict}>{V[r.verdict]}</td></tr> })}</tbody></table>
}
export function PlanTab() {
  const { user, act, toast, byId, skills } = useStore(), p = activePlan(user), [again, setAgain] = useState<string[] | undefined>(), old = user.plans.filter(x => x.closed)
  const name = (x: TrainPlan) => x.skills.map(s => skills.find(k => k.id === s)?.name ?? s).join(', ')
  const past = old.length > 0 && <section className="passados"><h2>Planos anteriores</h2>{[...old].reverse().map(x => <details key={x.id}><summary>{name(x)}<small>encerrado em {fmtMoment(x.closed!)}</small></summary><Report p={x} /></details>)}</section>
  if (!p) return <><Builder key={again?.join() ?? ''} start={again} />{past}</>
  const lessons = lessonsDone(user), st = stateOf(p, user, byId)
  const close = (msg: string) => { act(window.atlas.savePlan({ ...p, closed: new Date().toISOString() })); toast(msg, false, () => act(window.atlas.savePlan(p))) }
  const skip = (n: number) => { act(window.atlas.savePlan({ ...p, skipped: [...p.skipped, n] })); toast('Sessão pulada.', false, () => act(window.atlas.savePlan(p))) }
  const weeks = [...new Set(p.sessions.map(s => s.week))], cur = p.sessions[st.next]
  return <><section className="plano-treino"><header><div><h2>{name(p)}</h2><p>{plural(p.days, 'sessão', 'sessões')} de até {p.minutes} minutos por semana. {st.count} de {p.sessions.length} feitas.</p></div><button className="btn" onClick={() => close('Plano encerrado.')}>Encerrar plano</button></header>
    <ol className="semanas">{weeks.map(w => <li key={w}><span>Semana {w}</span><div>{p.sessions.map((s, n) => s.week === w && <i key={n} title={`Sessão ${n + 1}: ${KIND[s.kind]}`} className={[st.done[n] ? 'feita' : p.skipped.includes(n) ? 'pulada' : n === st.next ? 'agora' : '', s.kind !== 'treinar' ? 'teste' : ''].join(' ')}>{st.done[n] ? <Check size={14} aria-label={`Sessão ${n + 1} feita`} /> : n + 1}</i>)}</div></li>)}</ol>
    <p className="legenda">Os quadrados são medição e avaliação.</p>
    {cur ? <div className="sessao"><h2>Sessão {st.next + 1}<small>{KIND[cur.kind]}</small></h2><p>{cur.kind === 'medir' ? 'Faça como você joga hoje. É a sua linha de partida.' : cur.kind === 'avaliar' ? 'Os mesmos testes da primeira semana, com a mesma arma.' : 'Na ordem. Exercício de partida não trava a próxima sessão.'}</p>
      <ol>{cur.items.map(i => { const e = byId.get(i), ok = itemDone(p, st.next, i, user.results, lessons); return e && <li key={i}><button onClick={() => go(entryPath(e))}><i className={ok ? 'feito' : ''}>{ok && <Check size={14} aria-label="Feito" />}</i><span><b>{e.title}</b><small>{e.type === 'lesson' ? 'Aula' : e.summary}</small></span><small>{length(e)}</small></button></li> })}</ol>
      <button className="link" onClick={() => skip(st.next)}>Pular esta sessão</button>
      {st.later.length > 0 && <div className="depois"><h3>Esperando você jogar</h3><p className="onde">{[...new Map(st.later.map(l => [l.id, l.session])).keys()].map(i => { const e = byId.get(i); return e && <button key={i} className="chip" onClick={() => go(entryPath(e))}>{e.title}</button> })}</p></div>}</div>
      : <div className="sessao"><h2>Plano concluído</h2><Report p={p} /><p>Resultado de uma medição só oscila. Use como direção, não como nota.</p><button className="btn forte" onClick={() => { const r = report(p, user.results, byId), keep = p.skills.filter(s => r.find(x => x.id === skills.find(k => k.id === s)?.test)?.verdict !== 'subiu'); setAgain(keep); close('Plano guardado em Planos anteriores.') }}>Montar o próximo plano</button></div>}
  </section>{past}</>
}
export function DrillsTab() {
  const { list, skills, user } = useStore(), [s, set] = useState('todos'), [w, setW] = useState('todos')
  const all = (list('drill') as Drill[]).filter(d => (s === 'todos' || d.data.skills.includes(s)) && (w === 'todos' || d.data.where === w)).sort((a, b) => a.data.level - b.data.level || a.title.localeCompare(b.title))
  return <section className="exercicios"><Filter value={s} set={set} options={[['todos', 'Todos'], ...skills.map(k => [k.id, k.name] as [string, string])]} /><Filter value={w} set={setW} options={[['todos', 'Qualquer lugar'], ...Object.entries(WHERE)]} />
    {all.length ? <ul>{all.map(e => { const r = ofDrill(user.results, e.id), g = goalOf(e.data, r); return <li key={e.id}><button onClick={() => go(entryPath(e))}><span><b>{e.title}</b><small>{e.summary}</small></span><small>{length(e)}</small><span className="ultimo">{r.length ? <><b>{r.at(-1)!.value}</b><small>{e.data.goals ? g.reached ? `Meta ${GOAL_NAMES[g.reached - 1]}` : 'Rumo à Base' : plural(r.length, 'registro', 'registros')}</small></> : <small>Sem resultado</small>}</span></button></li> })}</ul> : <p className="vazio">Nenhum exercício deste assunto neste lugar. Troque um dos filtros.</p>}</section>
}
export function ProgressTab() {
  const { user, byId, skills } = useStore(), ids = [...new Set(user.results.map(r => r.drill))].filter(i => byId.has(i))
  const monday = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d }
  const weeks = Array.from({ length: 8 }, (_, i) => { const a = monday(Date.now()); a.setDate(a.getDate() - 7 * (7 - i)); const b = new Date(a); b.setDate(b.getDate() + 7); const at = (s: string) => new Date(s) >= a && new Date(s) < b; return { a, ex: user.results.filter(r => at(r.at)).length, au: user.progress.filter(p => at(p.at)).length } }), top = Math.max(1, ...weeks.map(w => w.ex + w.au))
  if (!ids.length && !user.progress.length) return <p className="vazio">Conclua uma aula ou anote um resultado. O seu histórico aparece aqui.</p>
  return <div className="progresso"><section><h2>Últimas oito semanas</h2><div className="colunas-semana" role="img" aria-label={weeks.map(w => `Semana de ${w.a.toLocaleDateString('pt-BR')}: ${w.ex} exercícios, ${w.au} aulas`).join('; ')}>{weeks.map(w => <div key={+w.a}><b>{w.ex + w.au || ''}</b><i className="au" style={{ height: w.au / top * 120 }} /><i className="ex" style={{ height: w.ex / top * 120 }} /><small>{w.a.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small></div>)}</div><p className="legenda chaves"><i className="k-voce" />exercícios <i className="k-aula" />aulas</p></section>
    {ids.length > 0 && <section><h2>Antes e agora</h2><p>Média dos três primeiros resultados contra a dos três últimos. Aparece a partir de quatro.</p><table className="boletim"><thead><tr><th scope="col">Exercício</th><th scope="col">Antes</th><th scope="col">Agora</th><th scope="col">Meta</th></tr></thead><tbody>{ids.map(i => { const e = byId.get(i) as Drill, r = ofDrill(user.results, i), g = goalOf(e.data, r), m = (x: TrainResult[]) => x.reduce((s, y) => s + y.value, 0) / x.length, a = m(r.slice(0, 3)), b = m(r.slice(-3)), c = r.length < 4 ? 0 : (b - a) * (e.data.less ? -1 : 1)
      return <tr key={i}><th scope="row"><button className="link" onClick={() => go(entryPath(e))}>{e.title}</button><small>{skills.filter(s => e.data.skills.includes(s.id)).slice(0, 3).map(s => s.name).join(', ')}</small></th><td>{r.length < 4 ? plural(r.length, 'resultado', 'resultados') : n1(a)}</td><td className={c > 0 ? 'v-subiu' : c < 0 ? 'v-caiu' : ''}>{r.length < 4 ? r.at(-1)!.value : n1(b)}</td><td>{e.data.goals ? g.reached ? GOAL_NAMES[g.reached - 1] : 'Nenhuma ainda' : 'Pessoal'}</td></tr> })}</tbody></table></section>}</div>
}
/** Chamada do painel: a próxima sessão, ou o convite para montar um plano. */
export function PlanCall() {
  const { user, byId } = useStore(), p = activePlan(user)
  if (!p) return <div className="trilha-mini"><h3>Plano de treino</h3><button className="proxima" onClick={() => go('academia/plano')}><span>Montar um plano para as suas dificuldades</span></button></div>
  const st = stateOf(p, user, byId), s = p.sessions[st.next]
  return <div className="trilha-mini"><h3>Plano de treino</h3><p>{s ? `Sessão ${st.next + 1} de ${p.sessions.length}: ${s.items.map(i => byId.get(i)?.title).filter(Boolean).join(', ')}.` : 'Plano concluído. Veja o que melhorou.'}</p><button className="proxima" onClick={() => go('academia/plano')}><span>{s ? 'Abrir a sessão' : 'Ver o resultado'}</span></button></div>
}
