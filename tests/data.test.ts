import { topSpeed, vehicleStat } from '../src/shared/vehicle'
import { answer, EXAMPLES, type Knowledge } from '../src/shared/assistant'
import { isOfficial, joinNotes, mentionsIn, missingFrom, noteLines, pendingOf, readSite, readSteam, unreadBy, type CheckResult } from '../src/shared/updates'
import { AREAS } from '../src/shared/areas'
import SITE_FALLOFF from './falloff.json'
import { falloff, flight, shoot, type Aim, type Ballistics } from '../src/shared/ballistics'
import { atLeastOne, cleanCollection, cleanLoadout, hasItem, MAX_ITEMS, moveItem, newCollection, toggleItem, cleanSample, cleanSquad, loadoutNotes, partsFor, PART_SLOTS, placesFor, squadNotes, swapGun, wilson } from '../src/shared/builds'
import { nextCircle, options, run, stayOdds, wall } from '../src/shared/zonesim'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { ContentDb } from '../src/main/db/content'
import { compareApp, FILES, readRelease } from '../src/shared/release'
import { cleanSettings, MIGRATIONS, UserDb } from '../src/main/db/user'
import { validatePack } from '../src/main/db/validate'
import { bestFlights, FLIGHTS, planJump, reachable, routeEnds } from '../src/shared/drop'
import { damageAt } from '../src/shared/blast'
import { cleanChoice, DEFAULT_CHOICE, kitGuns, kitWeight, recommendKit, type KitChoice, type KitData } from '../src/shared/kit'
import { buildExam, buildPlan, cleanPlan, cleanResult, goalOf, itemDone, MAX_SKILLS, planState, report, type DrillData, type Situation, type Skill, type TrainPlan, type TrainResult } from '../src/shared/training'
import { bearing, cleanMark, cleanRoute, routeMeters } from '../src/shared/plan'
import { inRange, mortarSetting } from '../src/shared/mortar'
import { clock, legAt, zoneLegs } from '../src/shared/zone'
import { cleanMatch, MAX_MOMENTS, parseTime, phaseAt, summary, type MatchLog } from '../src/shared/diary'
import { compareTeams, gamePoints, PLACE_POINTS, totals } from '../src/shared/points'
import { currentRotation } from '../src/shared/rotation'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'atlas-')) })
const content = () => new ContentDb(join(dir, 'c.db'), ['content', join(dir, 'packs')])
const user = () => new UserDb(join(dir, 'user.db'), join(dir, 'backups'))

describe('conteúdo', () => {
  it('importa todos os pacotes sem erro e resolve referências', () => {
    const c = content()
    expect(c.errors).toEqual([])
    for (const u of c.updates()) for (const id of u.data.affects) expect(c.entry(id), id).not.toBeNull()
    for (const t of c.document('tracks')) for (const m of t.modules) if (m.entryId) expect(c.entry(m.entryId), m.entryId).not.toBeNull()
    const maps = new Set(c.entries('map').map(m => m.data.slug))
    const r = c.document('rotation')
    for (const [reg, weeks] of Object.entries<string[][]>(r.regions)) { expect(weeks.length, reg).toBe(r.starts.length); weeks.flat().forEach(m => expect(maps.has(m), m).toBe(true)) }
    for (const v of c.entries('vehicle')) v.data.maps.forEach((m: string) => expect(maps.has(m), m).toBe(true))
    for (const w of c.entries('weapon')) if (w.data.stats) for (const n of Object.values<number>(w.data.stats)) expect(n >= 0 && n <= 100).toBe(true)
  })
  it('recusa entrada sem fonte', () => {
    const p = JSON.parse(readFileSync('content/10-weapons.json', 'utf8'))
    p.entries[0].evidence.sources = []
    expect(validatePack(p, content().sourceIds())).toEqual(['arma/m16a4: sem fonte'])
    expect(validatePack({ id: 'x' }, new Set())).toHaveLength(1)
  })
  it('nenhuma ficha da base fica sem conferência', () => {
    const all = ['weapon', 'vehicle', 'spots', 'guide', 'lesson', 'map'].flatMap(t => content().entries(t as any))
    expect(all.filter(e => e.review.length).map(e => e.id)).toEqual([])
    expect(all.filter(e => e.evidence.reviewed)).toHaveLength(59)
  })
  it('sem conferência, ou com atualização posterior a ela, a ficha volta a pedir revisão', () => {
    const edit = (file: string, fn: (p: any) => void) => { const p = JSON.parse(readFileSync('content/' + file, 'utf8')); fn(p); mkdirSync(join(dir, 'packs'), { recursive: true }); writeFileSync(join(dir, 'packs', file), JSON.stringify(p)) }
    edit('10-weapons.json', p => { for (const e of p.entries) if (['arma/pickaxe', 'arma/mp9'].includes(e.id)) delete e.evidence.reviewed })
    edit('50-updates.json', p => { const u = structuredClone(p.entries[0]); u.id = 'atualizacao/45-1'; u.data.version = '45.1'; u.data.releasedAt = '2027-02-01'; u.data.affects = ['veiculo/uaz']; u.data.affectsWhy = { 'veiculo/uaz': 'Mudou.' }; p.entries.unshift(u) })
    const c = content()
    expect(c.entry('arma/pickaxe')!.review[0]).toContain('44.2')
    expect(c.entry('arma/mp9')!.review[0]).toContain('24 meses')
    expect(c.entry('veiculo/uaz')!.review).toEqual(['A atualização 45.1 é posterior à ficha. Mudou.'])
    expect(c.entry('veiculo/rony')!.review).toEqual([])
  })
  it('veículos: a vida segue as porcentagens da 44.1 e o texto diz o grau de certeza', () => {
    const c = content(), d = (id: string) => c.entry('veiculo/' + id)!.data
    expect(['uaz', 'dacia', 'buggy', 'van', 'pico-bus', 'tukshai'].map(i => d(i).health)).toEqual([1320, 1100, 810, 2875, 2070, 1100])
    expect(vehicleStat(d('uaz'), 'health')).toBe('cerca de 1.320'); expect(vehicleStat(d('uaz'), 'speedLand')).toBe('mais de 107 km/h')
    expect(vehicleStat(d('pillar'), 'speedLand')).toBe('cerca de 162 km/h'); expect(vehicleStat(d('brdm-2'), 'health')).toBe('2.500 (antigo)')
    expect(vehicleStat(d('coupe-rb'), 'speedLand')).toBe('150 km/h'); expect(vehicleStat(d('boat'), 'speedLand')).toBeNull(); expect(topSpeed(d('airboat'))).toBe('speedWater')
  })
  it('armas conferidas têm o mesmo dano na ficha e na calculadora', () => {
    const c = content(), guns = c.document('ballistics').guns
    for (const e of c.entries('weapon')) { const g = guns[e.id]; if (e.evidence.reviewed && e.data.stats && g && g.pellets === 1) expect(g.damage, e.id).toBe(e.data.stats.damage) }
  })
  it('pacote instalado substitui o original e reconstrói o banco', async () => {
    const c = content()
    cpSync('content/10-weapons.json', join(dir, 'packs', '10-weapons.json'))
    const f = join(dir, 'packs', '10-weapons.json')
    const p = JSON.parse(readFileSync(f, 'utf8')); p.entries[1].title = 'M416 revisada'; writeFileSync(f, JSON.stringify(p))
    c.reload()
    expect(c.entry('arma/m416')!.title).toBe('M416 revisada')
    c.close(); writeFileSync(f, '{'); expect(content().errors[0]).toContain('JSON inválido')
  })
  it('tolera sintaxe de FTS digitada pelo usuário', () => {
    const c = content()
    for (const q of ['"', '* OR (', 'a AND NOT', "';--", '', '   ', 'NEAR(']) expect(() => c.search(q)).not.toThrow()
  })
  const first = (q: string) => content().search(q).slice(0, 6).map(h => h.id)
  it.each([
    ['Onde encontrar veículos em Erangel?', 'mapa/erangel'],
    ['Como controlar o recoil da Beryl M762?', 'arma/beryl-m762'],
    ['Quais são os melhores locais para pousar em Miramar?', 'mapa/miramar'],
    ['Onde ficam as salas secretas de Taego?', 'salas/taego'],
    ['Como cair mais rápido do avião?', 'aula/cair-mais-rapido'], ['pulos estratégicos', 'aula/pulos-estrategicos'], ['Quais locais têm mais loot em Miramar?', 'fama/miramar'],
    ['besta', 'arma/crossbow'], ['m416', 'arma/m416'], ['ranqueada', 'aula/rotacao-de-mapas'],
    ['Quanto tempo leva para a zona fechar?', 'guia/zona-azul'], ['Qual o dano da zona azul por fase?', 'guia/zona-azul'], ['Quanto cura o kit médico?', 'guia/cura-e-energia'],
    ['Qual empunhadura reduz o recuo vertical?', 'acessorio/vertical-foregrip'], ['compensador', 'acessorio/compensator'], ['silenciador', 'acessorio/suppressor'],
    ['como cozinhar granada', 'arma/frag-grenade'], ['fumaça', 'arma/smoke-grenade'], ['C4', 'arma/c4'], ['Como controlar o recoil?', 'guia/recoil'],
    ['ouvir passos', 'guia/som'], ['reviver companheiro', 'guia/derrubado'], ['colete nível 3', 'guia/protecao'], ['tecla para inclinar', 'guia/controles'],
    ['Onde encontrar carro em Taego?', 'carros/taego'], ['planador em Rondo', 'planadores/rondo'], ['onde abastecer em Miramar', 'postos/miramar'], ['como calcular a distância do morteiro', 'guia/morteiro'], ['mortar', 'guia/morteiro'], ['como melhorar a mira', 'aula/mira'], ['O que faz o IGL?', 'guia/funcoes'], ['Como estruturar uma equipe competitiva?', 'guia/funcoes'], ['Como funciona a pontuação?', 'guia/pontuacao'], ['regulamento oficial', 'guia/regulamento'], ['Quem venceu o PGC?', 'guia/pgc-2026'], ['vagas para o mundial 2027', 'guia/temporada-2027'], ['split 2-2', 'guia/rotacao-de-equipe'], ['gatekeeping', 'guia/ataque-e-defesa'], ['regra smash', 'guia/formatos'], ['diário de partidas', 'guia/estudar-partidas'], ['scrim', 'guia/scrims'], ['treino de spray', 'treino/carregador-100'], ['treinar tracking', 'treino/alvo-em-movimento'], ['zerar mira longa distância', 'aula/tiro-longo'], ['como ver o replay', 'aula/rever-partidas'], ['quantas balas de 5.56 levar', 'guia/mochila'], ['quantas granadas e kits levar na mochila', 'guia/mochila'], ['Como fazer uma rotação segura no segundo círculo?', 'guia/rotacoes'], ['Como sair de uma região cercada por três squads?', 'guia/regiao-cercada'], ['Qual é a melhor posição para jogar o último círculo?', 'guia/ultimos-circulos'], ['1v4', 'guia/contra-varios'], ['túneis de Karakin', 'tuneis/karakin'],
  ])('busca: %s', (q, id) => expect(first(q)).toContain(id))
})

it('longa distância só traz armas de alcance alto no topo', () => {
  const c = content()
  const top = c.search('Qual arma tem melhor desempenho a longa distância?').slice(0, 5), guns = top.filter(h => h.kind === 'weapon')
  expect(guns.length).toBeGreaterThan(1)
  for (const h of guns) expect(c.entry(h.id)!.data.stats.range, h.title).toBeGreaterThanOrEqual(70)
})

describe('fase 2', () => {
  it('acessórios batem com a contagem oficial de encaixes de cada arma', () => {
    const c = content(), n: Record<string, Record<string, number>> = {}
    for (const a of c.entries('attachment')) for (const v of a.data.variants) { expect(new Set(v.weapons).size, a.id).toBe(v.weapons.length)
      for (const w of v.weapons) { expect(c.entry(w)?.type, w).toBe('weapon'); (n[w] ??= {})[a.data.slot] = (n[w][a.data.slot] ?? 0) + 1 } }
    for (const w of c.entries('weapon')) if (w.data.slots) for (const [s, q] of Object.entries(w.data.slots)) expect(n[w.id]?.[s] ?? 0, `${w.id} ${s}`).toBe(q)
  })
  it('porcentagens e atalhos apontam para fontes e páginas que existem', () => {
    const c = content(), src = c.sourceIds()
    for (const a of c.entries('attachment')) for (const e of a.data.effects) { expect(src.has(e.source), a.id).toBe(true); expect(a.evidence.sources.some(s => s.id === e.source), a.id).toBe(true) }
    for (const t of ['guide', 'lesson', 'drill'] as const) for (const e of c.entries(t)) for (const r of e.data.related ?? []) expect(c.entry(r), `${e.id} > ${r}`).not.toBeNull()
    for (const t of ['guide', 'lesson', 'drill', 'attachment', 'throwable'] as const) for (const e of c.entries(t)) for (const b of e.body) {
      if (b.t === 'table') for (const r of b.rows) expect(r.length, `${e.id}: ${b.title}`).toBe(b.cols.length)
      if (b.t === 'quiz') expect(b.answer, e.id).toBeLessThan(b.options.length)
    }
  })
  it('a curva reproduz a tabela de dano publicada', () => {
    const c = content(), at = (id: string, m: number) => Math.round(damageAt(c.entry(id)!.data.curve, m))
    for (const [m, d] of [[0, 500], [1, 386], [2, 271], [3, 157], [5, 85], [7.5, 60]]) expect(at('arma/frag-grenade', m), `frag ${m} m`).toBe(d)
    for (const [m, d] of [[0, 1337], [1, 1213], [2, 1090], [3, 966], [7.5, 409], [10, 100], [15, 75], [20, 44]]) expect(at('arma/c4', m), `c4 ${m} m`).toBe(d)
    for (const [m, d] of [[0, 300], [1, 226], [3, 77]]) expect(at('arma/sticky-bomb', m), `sticky ${m} m`).toBe(d)
    for (const e of c.entries('throwable')) if (e.data.kill) { expect(damageAt(e.data.curve, e.data.kill)).toBeGreaterThanOrEqual(99.9); expect(damageAt(e.data.curve, e.data.kill + .1)).toBeLessThan(100) }
    expect(at('arma/frag-grenade', 11)).toBe(0)
  })
  it('os tempos da zona somam a duração oficial', () => {
    const z = content().entry('guia/zona-azul')!.data.zones
    const n = zoneLegs(z.normal), r = zoneLegs(z.ranqueada)
    expect(clock(n.at(-1)!.to)).toBe('28:50'); expect(clock(r.at(-1)!.to)).toBe('30:10'); expect(z.normal.phases).toHaveLength(9); expect(z.ranqueada.phases).toHaveLength(9)
    expect(legAt(n, 0).kind).toBe('inicio'); expect(legAt(n, 90)).toMatchObject({ phase: 1, kind: 'espera' }); expect(legAt(n, 330)).toMatchObject({ phase: 1, kind: 'fecha', to: 600 }); expect(legAt(n, 99999).phase).toBe(9)
  })
  it('granadas mantêm o endereço antigo, então favoritos e notas continuam valendo', () => {
    const c = content(); for (const x of ['frag-grenade', 'smoke-grenade', 'stun-grenade', 'molotov-cocktail', 'sticky-bomb', 'c4', 'bz-grenade']) expect(c.entry('arma/' + x)!.type).toBe('throwable')
  })
})

describe('rotação', () => {
  const r = JSON.parse(readFileSync('content/40-rotation.json', 'utf8')).documents.rotation
  it('escolhe a semana certa e avisa quando o calendário vence', () => {
    expect(currentRotation(r, 'SA', new Date('2026-12-31T13:00:00Z'))).toMatchObject({ maps: ['erangel', 'taego', 'sanhok'], week: 5, status: 'atual' })
    expect(currentRotation(r, 'SA', new Date('2026-12-30T01:59:00Z'))).toMatchObject({ week: 4, maps: ['erangel', 'rondo', 'paramo'] })
    expect(currentRotation(r, 'SEA', new Date('2026-12-10T00:00:00Z'))!.maps).toContain('paramo')
    expect(currentRotation(r, 'SA', new Date('2027-01-06T02:00:00Z'))!.status).toBe('vencido')
    expect(currentRotation(r, 'SA', new Date('2026-12-01T00:00:00Z'))!.status).toBe('futuro')
  })
})

describe('dados do jogador', () => {
  it('sobrevive a fechar e abrir', () => {
    const u = user()
    u.setFavorite('arma/m416', true); u.setNote('arma/m416', 'usar com 3x'); u.setProgress('aula/modos-de-jogo', true); u.visit('mapa/erangel'); u.saveSettings({ region: 'EU' })
    u.close()
    const s = user().state()
    expect(s.favorites[0].entryId).toBe('arma/m416'); expect(s.notes[0].text).toBe('usar com 3x')
    expect(s.progress).toHaveLength(1); expect(s.history).toHaveLength(1); expect(s.settings.region).toBe('EU'); expect(s.settings.intro).toBe('completa')
  })
  it('restaura backup e guarda o estado anterior', () => {
    const u = user(); u.setFavorite('a', true); const b = u.backup(); u.setFavorite('b', true)
    u.restore(b)
    expect(u.state().favorites.map(f => f.entryId)).toEqual(['a'])
    expect(u.backups().some(x => x.name.includes('antes-de-restaurar'))).toBe(true)
    expect(() => u.restore('../user.db')).toThrow()
  })
  it('restaura o backup mais antigo mesmo com o limite de cópias atingido', () => {
    const u = user(); u.setFavorite('a', true); const b = u.backup('m0'); u.setFavorite('b', true)
    for (let i = 1; i < 10; i++) u.backup('m' + i)
    u.restore(b)
    expect(u.state().favorites).toHaveLength(1); expect(u.backups().length).toBeLessThanOrEqual(10)
  })
  it('recupera do backup quando o arquivo está danificado', () => {
    const u = user(); u.setFavorite('a', true); u.backup(); u.close()
    writeFileSync(join(dir, 'user.db'), 'lixo que não é sqlite '.repeat(500))
    const v = user()
    expect(v.recovered).toContain('recuperados'); expect(v.state().favorites).toHaveLength(1)
    expect(readdirSync(dir).some(f => f.includes('danificado'))).toBe(true)
  })
  it('exporta e importa, e recusa arquivo estranho', () => {
    const u = user(); u.setNote('x', 'oi'); const data = JSON.parse(JSON.stringify(u.export())); u.setNote('x', '')
    data.user.settings.region = 'MARTE'
    u.import(data)
    expect(u.state().notes[0].text).toBe('oi'); expect(u.state().settings.region).toBe('SA')
    expect(() => u.import({})).toThrow()
  })
})

describe('planejador de salto', () => {
  const E = 816000, km = 1000 / 8160
  it('rota sobre o destino: sai 725 m antes, no sentido do voo', () => {
    const j = planJump({ x: .5, y: .5 }, { x: 0, y: .5 }, { x: 1, y: .5 }, E)!
    expect(j.kind).toBe('ideal'); expect(j.distance).toBeCloseTo(725); expect(j.exit.x).toBeCloseTo(.5 - .725 * km)
    expect(planJump({ x: .5, y: .5 }, { x: 1, y: .5 }, { x: 0, y: .5 }, E)!.exit.x).toBeCloseTo(.5 + .725 * km)
  })
  it('rota ao lado mantém 725 m; rota distante avisa e usa o ponto mais próximo', () => {
    const j = planJump({ x: .5, y: .5 + .5 * km }, { x: .2, y: .5 }, { x: .3, y: .5 }, E)!
    expect(j.kind).toBe('ideal'); expect(j.distance).toBeCloseTo(725); expect(j.closest).toBeCloseTo(500)
    const l = planJump({ x: .5, y: .5 + 2 * km }, { x: 0, y: .5 }, { x: 1, y: .5 }, E)!
    expect(l.kind).toBe('longe'); expect(l.closest).toBeCloseTo(2000); expect(l.exit.x).toBeCloseTo(.5)
  })
  it('destino na borda não pede salto fora do mapa; pontos iguais não formam rota', () => {
    const j = planJump({ x: .03, y: .5 }, { x: .2, y: .5 }, { x: .8, y: .5 }, E)!
    expect(j.kind).toBe('borda'); expect(j.exit.x).toBeCloseTo(0)
    expect(planJump({ x: .5, y: .5 }, { x: .1, y: .1 }, { x: .1, y: .1 }, E)).toBeNull()
    const [s, e] = routeEnds({ x: .4, y: .4 }, { x: .6, y: .6 }); expect([s.x, s.y, e.x, e.y].map(n => +n.toFixed(6))).toEqual([0, 0, 1, 1])
  })
  it('24 rotas prontas: únicas, de borda a borda e com o nome certo', () => {
    expect(new Set(FLIGHTS.map(f => f.id)).size).toBe(24); expect(new Set(FLIGHTS.map(f => [f.a.x, f.a.y, f.b.x, f.b.y].map(n => n.toFixed(4)).join())).size).toBe(24)
    for (const f of FLIGHTS) for (const p of [f.a, f.b]) { expect(Math.min(p.x, p.y, 1 - p.x, 1 - p.y), f.id).toBeCloseTo(0) }
    const f = FLIGHTS.find(x => x.way === 'do oeste para o leste' && x.side === 'direita')!; expect(f.by).toBe('pelo lado sul'); expect(f.a).toMatchObject({ x: 0, y: .75 }); expect(f.b.x).toBeCloseTo(1); expect(f.arrow).toBe('→')
  })
  it('para toda cidade, a melhor rota é a que solta mais cedo, e o alcance concorda', () => {
    for (const e of content().entries('map').filter(x => x.data.group === 'rotacao')) for (const p of e.data.pins) {
      const l = bestFlights(p, e.data.extentCm), fast = l.filter(x => x.jump.kind !== 'longe'); expect(l).toHaveLength(24); expect(l.slice(0, fast.length)).toEqual(fast)
      for (let i = 1; i < fast.length; i++) expect(fast[i].flown).toBeGreaterThanOrEqual(fast[i - 1].flown)
      for (const x of l) { expect(x.jump.exit.x >= -1e-9 && x.jump.exit.x <= 1 + 1e-9 && x.jump.exit.y >= -1e-9 && x.jump.exit.y <= 1 + 1e-9).toBe(true); expect(reachable(e.data.pins, x.f.a, x.f.b, e.data.extentCm).some((r: any) => r.place === p)).toBe(x.jump.kind !== 'longe') }
    }
  })
  it('locais apontam para mapas existentes e ficam dentro deles', () => {
    const c = content(), maps = new Set(c.entries('map').map(m => m.data.slug))
    for (const s of c.entries('spots')) { expect(maps.has(s.data.map), s.id).toBe(true); for (const p of s.data.points) { expect(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1, p.name).toBe(true) } }
  })
})

describe('marcas e rotas', () => {
  const m = { id: 'm-0001', map: 'erangel', kind: 'loot', x: .5, y: .25, name: 'Casa azul', note: '', at: '2026-12-31T00:00:00.000Z' }
  const r = { id: 'r-0001', map: 'erangel', kind: 'carro', points: [{ x: 0, y: 0 }, { x: .5, y: 0 }], name: '', note: '', at: m.at }
  it('gravam, mudam, apagam e sobrevivem a fechar', () => {
    let u = user(); u.saveMark(m); u.saveMark({ ...m, name: 'Casa verde' }); u.saveRoute(r); u.close(); u = user()
    expect(u.state().marks).toEqual([{ ...m, name: 'Casa verde' }]); expect(u.state().routes).toEqual([r])
    u.deleteMark(m.id); u.deleteRoute(r.id); expect(u.state().marks).toEqual([]); expect(u.state().routes).toEqual([])
  })
  it('recusam dado estragado e vão junto na exportação', () => {
    for (const bad of [{ x: 2 }, { map: '../x' }, { kind: 'constructor' }, { id: '' }, { y: NaN }]) expect(cleanMark({ ...m, ...bad })).toBeNull()
    for (const points of [[], [{ x: 0, y: 0 }], [{ x: 0, y: 0 }, { x: 9, y: 0 }], Array(101).fill({ x: 0, y: 0 })]) expect(cleanRoute({ ...r, points })).toBeNull()
    const u = user(); expect(() => u.saveMark({ ...m, x: -1 })).toThrow()
    u.saveMark(m); u.saveRoute(r); const f = JSON.parse(JSON.stringify(u.export())); u.deleteMark(m.id); u.deleteRoute(r.id)
    f.user.marks.push({ id: 'lixo' }); u.import(f); expect(u.state().marks).toEqual([m]); expect(u.state().routes).toEqual([r])
    delete f.user.marks; delete f.user.routes; expect(() => u.import(f)).not.toThrow() // arquivo da 0.4.0
  })
  it('banco da 0.4.0 ganha as tabelas novas sem perder nada e com backup', () => {
    const f = join(dir, 'user.db'), old = new DatabaseSync(f); old.exec(MIGRATIONS[0]); old.exec("PRAGMA user_version=1; INSERT INTO favorites VALUES('arma/m416','2026-12-31')"); old.close()
    const u = user(); expect(u.recovered).toBeNull(); expect(u.state().favorites).toHaveLength(1); expect(u.state().marks).toEqual([]); u.saveMark(m)
    expect(u.backups().some(b => b.name.includes('antes-da-migracao'))).toBe(true)
  })
  it('medem em metros e no rumo da bússola do jogo', () => {
    expect(routeMeters([{ x: 0, y: 0 }, { x: .5, y: 0 }, { x: .5, y: .5 }], 816000)).toBeCloseTo(8160)
    const c = { x: .5, y: .5 }; expect([[.5, 0], [1, .5], [.5, 1], [0, .5]].map(([x, y]) => bearing(c, { x, y }))).toEqual([0, 90, 180, 270])
  })
})
describe('morteiro', () => {
  it('no plano, o ajuste é a própria distância', () => { for (const d of [121, 300, 450, 700]) expect(mortarSetting(d, 0)).toBeCloseTo(d, 6) })
  it('o tiro calculado passa pelo alvo, acima ou abaixo', () => {
    for (const d of [150, 300, 500, 600]) for (const h of [-60, -30, 30, 60]) {
      const R = mortarSetting(d, h)!, t = (700 + Math.sqrt(700 ** 2 - R ** 2)) / R // ângulo alto que dá R no plano
      expect(d * t - d * d * (1 + t * t) / 1400).toBeCloseTo(h, 6)
    }
  })
  it('bate com a fórmula publicada pelas ferramentas da comunidade', () => {
    const pub = (L: number, h: number) => { const b = h / L; return (L + b * (700 - Math.sqrt(490000 - 1400 * L * b - L * L))) / (b * b + 1) }
    for (const [L, h] of [[200, 30], [400, -30], [600, 60]]) expect(mortarSetting(L, h)).toBeCloseTo(pub(L, h), 6)
  })
  it('avisa fora do alcance', () => { expect(mortarSetting(690, 60)).toBeNull(); expect(inRange(mortarSetting(100, 0)!)).toBe(false); expect(inRange(120.6)).toBe(true); expect(inRange(701)).toBe(false) })
})
describe('locais da Fase 3', () => {
  it('planadores seguem a regra oficial da 43.2: 2 fixos e 20 possíveis', () => {
    const p = content().entries('spots').filter(s => s.id.startsWith('planadores/')); expect(p).toHaveLength(6)
    for (const s of p) { expect(s.data.points.filter((x: any) => x.tag === 'fixo'), s.id).toHaveLength(2); expect(s.data.points.filter((x: any) => x.level === 2), s.id).toHaveLength(20) }
  })
  it('carros dizem que os pontos foram conferidos depois da 43.2; nenhum ponto é repetido', () => {
    const c = content(); for (const s of c.entries('spots').filter(s => /^(carros|postos|barcos|salas|tuneis)/.test(s.id))) {
      if (s.id.startsWith('carros')) expect(s.evidence.reviewed!.text, s.id).toContain('43.2')
      expect(new Set(s.data.points.map((p: any) => `${p.x} ${p.y}`)).size, s.id).toBe(s.data.points.length)
      for (const r of s.data.related ?? []) expect(c.entry(r), r).not.toBeNull()
    }
    expect(c.updates()[0].data.version).toBe('44.2')
  })
})

describe('mochila', () => {
  const load = () => { const c = content(), d = c.entry('guia/mochila')!.data.kit as KitData, guns = kitGuns(c.entries('weapon'), Object.keys(d.ammo)); return { d, guns, rec: (p: Partial<KitChoice> = {}) => { const k = { ...DEFAULT_CHOICE, ...p }; return recommendKit(d, [k.w1, k.w2].flatMap(i => guns.filter(g => g.id === i)), k) } } }
  const q = (p: ReturnType<typeof recommendKit>, id: string) => p.rows.find(r => r.id === id)?.qty ?? 0
  it('usa os pesos corrigidos pelas notas oficiais', () => {
    const { d } = load(), w = (i: string) => d.items.find(x => x.id === i)!.w
    expect(d.ammo['7.62mm'].w).toBe(.6); expect(d.ammo.Bolt.w).toBe(1); expect([w('medkit'), w('pain'), w('smoke'), w('molotov'), w('stun'), w('frag')]).toEqual([15, 6, 14, 16, 12, 27]); expect(d.packs).toEqual([0, 150, 200, 250])
  })
  it('nunca passa do espaço, para toda arma, mochila, colete, estilo e modo', () => {
    const { d, guns, rec } = load(); let n = 0
    for (const g of guns) for (const w2 of ['', 'cal/7.62mm', 'arma/s12k']) for (const pack of [0, 1, 2, 3]) for (const vest of [true, false]) for (const style of ['equilibrado', 'combate', 'sobreviver'] as const) for (const team of [true, false]) {
      const p = rec({ w1: g.id, w2, pack, vest, style, team }); n++
      if (p.free < 0 || Math.abs(p.used - kitWeight(p.rows)) > .01 || p.rows.some(r => r.qty < 0 || r.qty % r.step)) throw new Error(JSON.stringify([g.id, w2, pack, vest, style, p]))
      for (const r of p.rows) { const i = d.items.find(i => i.id === r.id); if (i && r.qty > i.plan[style][1] + (team ? i.team ?? 0 : 0)) throw new Error(`${r.id} acima da meta`) }
    }
    expect(n).toBeGreaterThan(1500)
  })
  it('com mochila 3 fica dentro das faixas do guia', () => {
    const { rec } = load(), p = rec({ w1: 'arma/m416', w2: 'arma/kar98k', pack: 3 })
    expect(q(p, 'ammo/5.56mm')).toBe(150); expect(q(p, 'ammo/7.62mm')).toBe(50); expect(q(p, 'smoke')).toBe(3); expect(q(p, 'frag')).toBe(2); expect(q(p, 'molotov')).toBe(1)
    expect(q(rec({ w1: 'arma/m416', pack: 3, style: 'sobreviver' }), 'ammo/5.56mm')).toBe(120); expect(q(rec({ w1: 'arma/m416', pack: 3, style: 'combate' }), 'ammo/5.56mm')).toBe(180)
  })
  it('soma calibres iguais, avisa aperto e munição sem peso, e desconta os extras', () => {
    const { rec } = load(), same = rec({ w1: 'arma/m416', w2: 'arma/mini14', pack: 3 }); expect(same.rows.filter(r => r.cat === 'municao')).toHaveLength(1); expect(q(same, 'ammo/5.56mm')).toBe(200)
    expect(rec({ w1: 'arma/akm', w2: 'arma/slr', pack: 0, vest: false }).notes.join()).toContain('Falta espaço'); expect(rec({ w1: 'arma/p90' }).notes.join()).toContain('5.7mm')
    expect(rec({ extras: { pickup: 1 } }).used).toBeLessThanOrEqual(300); expect(q(rec({ extras: { pickup: 1 } }), 'pickup')).toBe(1); expect(rec({ pack: 0, vest: false, extras: { mortar: 1, pickup: 1 } }).notes.join()).toContain('não cabe')
  })
  it('a escolha é gravada, vai na exportação e recusa lixo', () => {
    const u = user(), k = { ...DEFAULT_CHOICE, w1: 'arma/akm', pack: 3 as const }; u.saveSettings({ kit: k }); expect(u.state().settings.kit).toEqual(k)
    const f = JSON.parse(JSON.stringify(u.export())); u.saveSettings({ kit: DEFAULT_CHOICE }); u.import(f); expect(u.state().settings.kit).toEqual(k)
    expect(cleanChoice(null)).toBeUndefined(); expect(cleanChoice({ w1: '<x>', pack: 9, style: 'constructor', reserve: 1e9, extras: { a: -1, __x: 3 } })).toEqual({ ...DEFAULT_CHOICE, reserve: 100 })
  })
})
describe('estratégias e combate', () => {
  it('têm fonte, pergunta de treino e relacionados que existem', () => {
    const c = content(), g = c.entries('guide').filter(e => ['estrategias', 'combate'].includes(e.area)); expect(g).toHaveLength(15)
    for (const e of g) { expect(e.body.some(b => b.t === 'quiz'), e.id).toBe(true); expect(e.evidence.status).toBe('comunidade'); for (const b of e.body) if (b.t === 'quiz') expect(b.options[b.answer], e.id).toBeTruthy()
      for (const r of e.data.related) expect(c.entry(r), `${e.id} -> ${r}`).not.toBeNull()
      for (const s of e.data.schemes ?? []) for (const [x, y] of [s.you, ...s.foes, ...s.paths.flat()]) expect(x >= 0 && x <= 100 && y >= 0 && y <= 92, `${e.id} ${s.name}`).toBe(true) }
  })
})

describe('treino', () => {
  const load = () => { const c = content(), byId = new Map((['lesson', 'guide', 'drill'] as const).flatMap(t => c.entries(t)).map(e => [e.id, e])); return { byId, skills: c.document('skills') as Skill[], sit: c.document('situations') as Situation[], drills: c.entries('drill') } }
  const at = (n: number) => new Date(Date.UTC(2027, 0, 1, 0, n)).toISOString()
  const res = (drill: string, value: number, n: number, session: number | null = null): TrainResult => ({ id: `res-${n}-${session}`, drill, value, note: '', at: at(n), plan: session === null ? null : 'plan-1', session })
  it('assuntos, exercícios e situações se ligam', () => {
    const { byId, skills, sit, drills } = load(); expect(skills).toHaveLength(10); expect(drills).toHaveLength(26)
    for (const s of skills) { for (const i of [...s.lessons, ...s.guides]) expect(byId.has(i), i).toBe(true); expect(byId.get(s.test)!.data.skills).toContain(s.id); expect(drills.filter(d => d.data.skills.includes(s.id) && !d.data.exam).length, s.id).toBeGreaterThanOrEqual(2); expect(sit.filter(x => x.skills.includes(s.id)).length, s.id).toBeGreaterThanOrEqual(2) }
    for (const x of sit) { expect(byId.has(x.from), x.q).toBe(true); expect(new Set(x.options).size).toBe(x.options.length) }
    for (const { id, data: d } of drills as { id: string; data: DrillData }[]) if (d.goals) { const o = [...d.goals].sort((a, b) => d.less ? b - a : a - b); expect(d.goals, id).toEqual(o); expect(Math.max(...d.goals), id).toBeLessThanOrEqual(d.max) }
  })
  it('todo plano possível cabe no tempo, mede no começo e repete no fim', () => {
    const { byId, skills } = load(); let n = 0
    const sets = skills.flatMap((a, i) => [[a.id], ...skills.slice(i + 1).flatMap((b, j) => [[a.id, b.id], ...skills.slice(i + j + 2).map(c => [a.id, b.id, c.id])])])
    for (const sel of sets) for (const days of [2, 3, 5]) for (const minutes of [15, 25, 40]) for (const level of [1, 3]) {
      const p = buildPlan({ skills: sel, days, minutes, level }, skills, byId, new Set()), tag = [sel, days, minutes, level].join(); n++
      if (p.length !== days * 4 || p.at(-1)!.week !== 4) throw new Error('tamanho ' + tag)
      for (const s of p) { if (!s.items.length || new Set(s.items).size !== s.items.length || s.items.some(i => !byId.has(i))) throw new Error('itens ' + tag); if (s.items.reduce((t, i) => t + byId.get(i)!.data.minutes, 0) > minutes) throw new Error('tempo ' + tag) }
      const of = (k: string) => p.filter(s => s.kind === k).flatMap(s => s.items)
      if (of('medir').join() !== of('avaliar').join() || !of('treinar').length) throw new Error('medição ' + tag)
      for (const k of sel) if (!of('treinar').some(i => byId.get(i)!.data.skills?.includes(k) || skills.find(s => s.id === k)!.lessons.includes(i))) throw new Error(`sem ${k} em ${tag}`)
      const lessons = p.flatMap(s => s.items).filter(i => i.startsWith('aula/')); if (new Set(lessons).size !== lessons.length) throw new Error('aula repetida ' + tag)
      if (!cleanPlan({ id: 'plan-1', at: at(0), skills: sel, days, minutes, sessions: p, skipped: [], closed: null })) throw new Error('recusado ' + tag)
    }
    expect(n).toBe(175 * 18); expect(buildPlan({ skills: ['mira'], days: 3, minutes: 25, level: 1 }, skills, byId, new Set(['aula/mira'])).flatMap(s => s.items)).not.toContain('aula/mira')
  })
  it('metas pedem dois resultados seguidos e respeitam menos é melhor', () => {
    const { byId } = load(), d = byId.get('treino/carregador-100')!.data as DrillData, l = byId.get('treino/por-que-cai')!.data as DrillData, own = byId.get('treino/aim-lab')!.data as DrillData, r = (...v: number[]) => v.map((x, i) => res('x', x, i))
    expect(goalOf(d, []).next).toBe(2); expect(goalOf(d, r(5)).reached).toBe(0); expect(goalOf(d, r(5, 3)).reached).toBe(2); expect(goalOf(d, r(4, 4)).next).toBeNull(); expect(goalOf(d, r(4, 4, 1)).reached).toBe(0)
    expect(goalOf(l, r(3, 3)).reached).toBe(2); expect(goalOf(l, r(5, 2)).reached).toBe(0)
    expect(goalOf(own, []).next).toBeNull(); expect(goalOf(own, r(20, 20, 20)).next).toBe(22); expect(goalOf(own, r(0)).next).toBe(1); expect(goalOf(own, r(300)).next).toBe(300)
  })
  it('sessões avançam com resultado, aula ou pulo, e o relatório compara começo e fim', () => {
    const { byId, skills } = load(), sessions = buildPlan({ skills: ['recoil'], days: 2, minutes: 15, level: 1 }, skills, byId, new Set())
    const p: TrainPlan = { id: 'plan-1', at: at(0), skills: ['recoil'], days: 2, minutes: 15, sessions, skipped: [], closed: null }
    const inMatch = (i: string) => byId.get(i)?.data.where === 'partida'
    expect(planState(p, [], new Set(), inMatch).next).toBe(0); expect(itemDone(p, 0, 'treino/carregador-100', [res('treino/carregador-100', 3, 1)], new Set())).toBe(false)
    const first = sessions[0].items.map((i, n) => res(i, 2, n, 0)); expect(planState(p, first, new Set(), inMatch).next).toBe(1); expect(planState({ ...p, skipped: [0] }, [], new Set(), inMatch).next).toBe(1)
    const end = sessions.length - 1, all = [...first, ...sessions[end].items.map((i, n) => res(i, i === 'treino/carregador-100' ? 4 : 1, 50 + n, end))]
    expect(Object.fromEntries(report(p, all, byId).map(r => [r.id, r.verdict]))).toMatchObject({ 'treino/carregador-100': 'subiu', 'treino/prova-de-decisao': 'caiu' }); expect(report(p, first, byId)[0].verdict).toBe('falta')
    expect(planState({ ...p, skipped: sessions.map((_, n) => n) }, [], new Set(), inMatch).finished).toBe(true)
  })
  it('exercício de partida espera sem travar, e o resultado vai para a sessão mais antiga', () => {
    const { byId } = load(), inMatch = (i: string) => byId.get(i)?.data.where === 'partida', m = 'treino/dentro-na-hora', a = 'treino/aim-lab'
    const p: TrainPlan = { id: 'plan-1', at: at(0), skills: ['zona'], days: 2, minutes: 15, skipped: [], closed: null, sessions: [{ week: 1, kind: 'medir', items: [m, a] }, { week: 1, kind: 'treinar', items: [a, m] }, { week: 2, kind: 'avaliar', items: [m, a] }] }
    const s0 = planState(p, [], new Set(), inMatch); expect([s0.next, s0.slot(m), s0.slot(a), s0.slot('treino/som-lab')]).toEqual([0, 0, 0, null])
    const r = [res(a, 20, 1, 0)], s1 = planState(p, r, new Set(), inMatch); expect([s1.next, s1.slot(m), s1.slot(a), s1.later.length]).toEqual([1, 0, 1, 1])
    r.push(res(m, 5, 2, 0), res(a, 21, 3, 1), res(a, 22, 4, 2)); const s2 = planState(p, r, new Set(), inMatch); expect([s2.next, s2.slot(m), s2.finished]).toEqual([1, 1, false])
    r.push(res(m, 6, 5, 1), res(m, 8, 6, 2)); expect(planState(p, r, new Set(), inMatch).finished).toBe(true); expect(report(p, r, byId).map(x => [x.from, x.to])).toEqual([[5, 8], [20, 22]])
  })
  it('a prova tem dez perguntas únicas e a resposta certa acompanha o embaralhamento', () => {
    const { byId, skills, sit } = load(), truth = new Map(sit.map(s => [s.q, s.options[s.answer]])), pos = [0, 0, 0]
    for (const sel of [[], ...skills.map(s => [s.id])]) for (let k = 0; k < 20; k++) { const e = buildExam(sel, skills, sit, byId); expect(e).toHaveLength(10); expect(new Set(e.map(q => q.q)).size).toBe(10); for (const q of e) if (truth.has(q.q)) { expect(q.options[q.answer]).toBe(truth.get(q.q)); pos[q.answer]++ } }
    expect(Math.min(...pos)).toBeGreaterThan(100)
  })
  it('resultados e planos persistem, exportam e recusam lixo; banco da 0.6.0 migra', () => {
    const f = join(dir, 'user.db'), old = new DatabaseSync(f); old.exec(MIGRATIONS[0]); old.exec(MIGRATIONS[1]); old.exec("INSERT INTO favorites VALUES('arma/akm','2026-12-31T00:00:00Z'); PRAGMA user_version=2"); old.close()
    const u = user(), { byId, skills } = load(), r = res('treino/aim-lab', 30, 1), p: TrainPlan = { id: 'plan-1', at: at(0), skills: ['mira'], days: 3, minutes: 25, sessions: buildPlan({ skills: ['mira'], days: 3, minutes: 25, level: 1 }, skills, byId, new Set()), skipped: [1], closed: null }
    expect(u.state().favorites).toHaveLength(1); expect(u.backups()[0].name).toContain('antes-da-migracao')
    u.saveResult(r); u.savePlan(p); const x = JSON.parse(JSON.stringify(u.export())); u.deleteResult(r.id); u.deletePlan(p.id); expect(u.state().plans).toEqual([])
    x.user.results.push({ id: 'ruim', drill: '../x', value: 1, at: at(1) }); u.import(x); expect(u.state().results).toEqual([r]); expect(u.state().plans).toEqual([p])
    for (const bad of [{ ...r, value: -1 }, { ...r, value: 1.5 }, { ...r, drill: 'arma/akm' }, { ...r, at: 'ontem' }, null]) { expect(cleanResult(bad)).toBeNull(); expect(() => u.saveResult(bad)).toThrow() }
    for (const bad of [{ ...p, skills: Array(MAX_SKILLS + 1).fill('mira') }, { ...p, sessions: [] }, { ...p, sessions: [{ week: 1, kind: 'x', items: ['aula/mira'] }] }]) expect(cleanPlan(bad)).toBeNull()
  })
})

describe('competitivo', () => {
  const guides = () => content().entries('guide').filter(e => e.area === 'competitivo')
  it('todo guia tem grupo, relacionados que existem e desenho dentro da área', () => {
    const c = content(), all = guides(); expect(all.length).toBe(16)
    for (const e of all) {
      expect(['equipe', 'estrategia', 'analise', 'campeonatos'], e.id).toContain(e.data.group)
      for (const r of e.data.related) expect(c.entry(r), `${e.id}: ${r}`).not.toBeNull()
      for (const s of e.data.schemes ?? []) for (const [x, y] of [s.you, ...s.foes, ...s.paths.flat()]) expect(x >= 0 && x <= 100 && y >= 0 && y <= 92, `${e.id}: ${s.name}`).toBe(true)
      for (const b of e.body) { if (b.t === 'quiz') expect(b.answer).toBeLessThan(b.options.length); if (b.t === 'table') for (const r of b.rows) expect(r.length, `${e.id}: ${b.title}`).toBe(b.cols.length) }
    }
    expect(all.find(e => e.id === 'guia/funcoes')!.data.roles).toHaveLength(8)
    for (const t of c.document('tracks')) for (const m of t.modules) expect(m.entryId, m.title).not.toBeNull()
  })
  it('tabelas publicadas fecham a soma: colocação mais abates dá o total', () => {
    const all = guides(), rows = (id: string, t: string) => (all.find(e => e.id === id)!.body.find((b: any) => b.title.startsWith(t)) as any).rows as string[][]
    for (const r of rows('guia/pgc-2026', 'Final')) expect(+r[2] + +r[3], r[1]).toBe(+r[4])
    for (const r of rows('guia/equipes-2026', 'Final')) expect(+r[2] + +r[3], r[0]).toBe(+r[4])
  })
  it('os tempos do regulamento são os mesmos da linha do tempo da ranqueada', () => {
    const c = content(), z = c.entry('guia/zona-azul')!.data.zones.ranqueada, t = c.entry('guia/dano-e-previsao')!.body[0] as any
    expect(t.rows.map((r: string[]) => [parseInt(r[2]), parseInt(r[3])])).toEqual(z.phases)
  })
  it('temporada em ordem, sem sobrepor', () => { const ev = guides().find(e => e.data.season)!.data.season.events; ev.forEach((e: any, i: number) => { expect(e.from < e.to).toBe(true); if (i) expect(e.from > ev[i - 1].to, e.name).toBe(true) }) })
  it('pontua como o exemplo do regulamento e desempata na ordem oficial', () => {
    expect(PLACE_POINTS.reduce((a, b) => a + b)).toBe(32); expect(gamePoints({ place: 3, kills: 10 })).toBe(15); expect(gamePoints({ place: 9, kills: 0 })).toBe(0); expect(totals([{ place: 1, kills: 5 }, { place: 16, kills: 2 }])).toEqual({ place: 10, kills: 7, total: 17 })
    const g = (place: number, kills: number) => ({ place, kills })
    expect(compareTeams([g(1, 0)], [g(2, 5)])).toEqual({ lead: -1, by: 'total' }); expect(compareTeams([g(1, 0)], [g(9, 10)])).toEqual({ lead: 10, by: 'colocacao' })
    expect(compareTeams([g(2, 1), g(1, 2)], [g(1, 2), g(2, 1)])).toEqual({ lead: 5, by: 'ultima' }); expect(compareTeams([g(1, 0), g(9, 3)], [g(1, 0), g(12, 3)])).toEqual({ lead: 3, by: 'ultimo-lugar' }); expect(compareTeams([g(3, 1)], [g(3, 1)])).toEqual({ lead: 0, by: 'dano' })
  })
  const mom = (id: string, t: number, verdict = 'boa', kind = 'briga') => ({ id: 'mom-' + id, t, kind, verdict, text: 'x', x: .5, y: .5 })
  const match = (id: string, p: any = {}): MatchLog => cleanMatch({ id: 'part-' + id, at: '2026-12-31T10:00:00.000Z', date: '2026-12-31', title: '', map: 'erangel', mode: 'ranqueada', kind: 'minha', team: '', place: 3, kills: 10, lesson: '', moments: [], ...p })!
  it('diário lê horários, acha a fase e resume os erros', () => {
    expect(['12:30', '12', '1230', '0:05', '12:75', 'abc', '', '99:00'].map(parseTime)).toEqual([750, 720, 750, 5, null, null, null, null])
    const z = content().entry('guia/zona-azul')!.data.zones; expect(phaseAt(z.ranqueada, 60).kind).toBe('inicio'); expect(phaseAt(z.ranqueada, 100)).toMatchObject({ phase: 1, kind: 'espera' }); expect(phaseAt(z.ranqueada, 300)).toMatchObject({ phase: 1, kind: 'fecha' })
    const s = summary([match('1', { moments: [mom('aa', 100, 'ruim'), mom('bb', 50)] }), match('2', { place: 12, kills: 0, moments: [mom('cc', 300, 'ruim')] }), match('3', { place: null, map: 'karakin', moments: [mom('dd', 300, 'duvida', 'pouso')] })], z, m => m === 'erangel')
    expect(s).toMatchObject({ scored: 2, place: 7.5, points: 7.5, top8: .5, zero: 1 }); expect(s.byKind[0]).toEqual({ key: 'briga', boa: 1, ruim: 2, duvida: 0 }); expect(s.byPhase.map(p => [p.key, p.ruim])).toEqual([['0', 0], ['1', 2]])
  })
  it('partidas persistem, exportam, recusam lixo; banco da 0.7.0 migra com backup', () => {
    const f = join(dir, 'user.db'), old = new DatabaseSync(f); for (const m of MIGRATIONS.slice(0, 3)) old.exec(m); old.exec("PRAGMA user_version=3; INSERT INTO favorites VALUES('arma/m416','2026-12-31T00:00:00.000Z')"); old.close()
    let u = user(); expect(u.backups().some(b => b.name.includes('antes-da-migracao'))).toBe(true); expect(u.state().favorites).toHaveLength(1)
    u.saveMatch(match('1', { moments: [mom('bb', 300), mom('aa', 100), { ...mom('cc', 5), kind: 'lixo' }, mom('aa', 9), { ...mom('dd', 400), x: 4 }] })); u.close(); u = user()
    const m = u.state().matches[0]; expect(m.moments.map(k => k.id)).toEqual(['mom-aa', 'mom-bb', 'mom-dd']); expect(m.moments[2].x).toBeNull()
    expect(() => u.saveMatch({ ...m, map: '../x' })).toThrow(); expect(() => u.saveMatch({ ...m, kind: 'constructor' })).toThrow(); expect(cleanMatch({ ...m, moments: Array.from({ length: 80 }, (_, i) => mom('n' + i, i)) })!.moments).toHaveLength(MAX_MOMENTS); expect(cleanMatch({ ...m, date: '2026-13-45' })).toBeNull()
    const out = u.export(); u.deleteMatch(m.id); expect(u.state().matches).toEqual([]); u.import({ ...out, user: { ...out.user, matches: [...out.user.matches, { id: 'x' }] } }); expect(u.state().matches).toEqual([m]); u.close()
  })
})

describe('ferramentas', () => {
  const ball = () => content().document('ballistics') as Ballistics, aim = (p: Partial<Aim> = {}): Aim => ({ zone: 'tronco', vest: 0, helmet: 0, m: 0, ...p })
  it('perda por distância igual à da calculadora do site, arma por arma', () => {
    const b = ball(), site = SITE_FALLOFF as Record<string, number[]>; expect(Object.keys(b.guns).sort()).toEqual(Object.keys(site).map(k => 'arma/' + k).sort())
    for (const [k, v] of Object.entries(site)) [25, 75, 150, 250, 375].forEach((m, i) => expect(Math.abs(falloff(b.guns['arma/' + k].falloff, m) - v[i]), `${k} a ${m} m`).toBeLessThan(6e-4))
  })
  it('dano, tiros e tempo batem com os valores publicados', () => {
    const b = ball(), akm = b.guns['arma/akm'], d = (g: string, z: Aim['zone']) => +shoot(b, b.guns['arma/' + g], aim({ zone: z })).damage.toFixed(1)
    expect((['cabeca', 'pescoco', 'peito', 'tronco', 'quadril', 'membro', 'canela', 'mao'] as const).map(z => d('akm', z))).toEqual([112.8, 84.6, 52.8, 48, 48, 25.9, 21.6, 13])
    expect(d('awm', 'tronco')).toBe(136.5); expect(d('awm', 'cabeca')).toBe(262.5); expect([d('m249', 'tronco'), d('m249', 'cabeca'), d('mini14', 'tronco'), d('scar-l', 'cabeca'), d('p18c', 'cabeca')]).toEqual([43.1, 94.3, 44.1, 98.7, 48.3])
    expect(shoot(b, akm, aim())).toMatchObject({ hits: 3, ttk: .2 }); expect(shoot(b, akm, aim({ vest: 3 }))).toMatchObject({ hits: 5, ttk: .4 }); expect(shoot(b, akm, aim({ zone: 'cabeca', helmet: 3 }))).toMatchObject({ hits: 2, ttk: .1 })
    expect(shoot(b, akm, aim({ zone: 'mao', vest: 3 })).damage).toBeCloseTo(12.96); expect(shoot(b, b.guns['arma/awm'], aim())).toMatchObject({ hits: 1, ttk: 0 })
    expect(shoot(b, b.guns['arma/s12k'], aim({ m: 200 }))).toMatchObject({ damage: 0, hits: Infinity, ttk: null }); expect(shoot(b, b.guns['arma/deagle'], aim()).ttk).toBeNull(); expect(shoot(b, b.guns['arma/sawed-off'], aim({ m: 60, vest: 3 })).reload).toBe(true)
  })
  it('mais longe ou mais colete nunca ajuda, e a bala leva tempo', () => {
    const b = ball()
    for (const [id, g] of Object.entries(b.guns)) { let last = 0; for (let m = 0; m <= 500; m += 5) { const s = shoot(b, g, aim({ m })); expect(s.hits, `${id} ${m}`).toBeGreaterThanOrEqual(last); last = s.hits; expect(shoot(b, g, aim({ m, vest: 3 })).hits).toBeGreaterThanOrEqual(s.hits) } }
    expect(flight(b.guns['arma/m416'], 100)).toBeCloseTo(.1207, 2); expect(flight(b.guns['arma/p92'], 50)).toBeNull(); expect(flight(b.guns['arma/s12k'], 300)).toBeNull(); expect(flight(b.guns['arma/m416'], 0)).toBe(0)
  })
  it('cada ferramenta tem guia, e nenhuma chance de loot vem pronta', () => {
    const all = content().entries('guide').filter(e => e.area === 'ferramentas'); expect(all.map(e => e.data.tool).sort()).toEqual(['comparador', 'loadout', 'loot', 'mapa', 'recuo', 'squad', 'zona'])
    const ids = new Set(['weapon', 'attachment', 'guide', 'lesson', 'drill'].flatMap(t => content().entries(t as any)).map(e => e.id)); for (const e of all) for (const r of e.data.related) expect(ids.has(r), r).toBe(true)
    expect(JSON.stringify(all.find(e => e.data.tool === 'loot')!.body)).not.toMatch(/\d+(,\d+)?% (dos|de chance)/)
  })
  it.each([['quantos tiros para derrubar', 'guia/comparador'], ['ttk', 'guia/comparador'], ['comparar armas', 'guia/comparador'], ['montar loadout', 'guia/loadout'], ['simulador de zona', 'guia/simulador-de-zona'], ['chance de loot', 'guia/amostra-de-loot'], ['qual arma tem mais recoil', 'guia/recuo-por-arma'], ['medir distância no mapa', 'guia/mapa-de-trabalho'], ['composição do squad', 'guia/planejador-de-squad']])('"%s" acha a ferramenta', (q, id) => { expect(content().search(q).slice(0, 6).map(h => h.id)).toContain(id) })
  it('margem de erro de Wilson e chance em vários lugares', () => {
    const w = wilson(10, 50)!; expect(w.p).toBe(.2); expect(w.lo).toBeCloseTo(.1124, 3); expect(w.hi).toBeCloseTo(.3304, 3)
    expect(wilson(0, 0)).toBeNull(); expect(wilson(0, 10)).toMatchObject({ lo: 0 }); expect(wilson(0, 10)!.hi).toBeCloseTo(.2775, 3); expect(wilson(10, 10)!.hi).toBe(1); expect(wilson(200, 1000)!.hi - wilson(200, 1000)!.lo).toBeLessThan(.06)
    expect(atLeastOne(.2, 3)).toBeCloseTo(.488); expect(placesFor(.2, .9)).toBe(11); expect(atLeastOne(.2, 11)).toBeGreaterThanOrEqual(.9); expect(atLeastOne(.2, 10)).toBeLessThan(.9); expect(placesFor(0, .9)).toBe(Infinity)
  })
  it('todo próximo círculo cabe no atual, e a chance do centro é a esperada', () => {
    let s = 7; const rnd = () => (s = Math.imul(s, 48271) % 2147483647, (s >>> 0) % 2147483647 / 2147483647), c = { x: .5, y: .5, r: 2000 }, side = 8000
    for (let i = 0; i < 3000; i++) { const n = nextCircle(c, .55, side, rnd); expect(n.r).toBeCloseTo(1100); expect(Math.hypot(n.x - .5, n.y - .5) * side + n.r).toBeLessThanOrEqual(2000.001) }
    for (let i = 0; i < 500; i++) { const n = nextCircle({ x: 0, y: 0, r: 2000 }, .55, side, rnd); expect(n.x).toBeGreaterThanOrEqual(0); expect(n.y).toBeGreaterThanOrEqual(0) }
    // Círculo com menos da metade do raio: o centro cai dentro quando o sorteio fica a menos de r do centro.
    expect(stayOdds(c, .55, { x: .5, y: .5 }, side, 3000, rnd)).toBe(1); expect(stayOdds(c, .4, { x: .5, y: .5 }, side, 6000, rnd)).toBeCloseTo((.4 / .6) ** 2, 1); expect(stayOdds(c, .55, { x: .9, y: .5 }, side, 500, rnd)).toBe(0)
  })
  it('corrida até a zona: folga, limite de saída e dano no azul', () => {
    const white = { x: .5, y: .5, r: 1000 }, blue = { x: .5, y: .5, r: 2000 }, z = { wait: 60, shrink: 120, dps: 1, blue, white }, you = { x: .75, y: .5 }
    expect(run(z, { x: .5, y: .5 }, 0, 6.3, 1.2, 8000)).toMatchObject({ meters: 0, inBlue: 0, damage: 0 })
    const a = run(z, you, 0, 10, 1, 8000); expect(a).toMatchObject({ meters: 1000, need: 100, left: 180, spare: 80, latest: 80, inBlue: 0 })
    const late = run(z, you, 170, 10, 1, 8000); expect(late.spare).toBe(-90); expect(late.inBlue).toBeGreaterThan(80); expect(late.damage).toBe(late.inBlue)
    expect(run({ ...z, blue: null }, you, 170, 10, 1, 8000).inBlue).toBe(0); expect(run(z, you, 0, 1, 1, 8000).latest).toBeNull(); expect(wall(blue, white, .5).r).toBe(1500)
    for (const r of [a, late, run(z, white, 0, 6, 1, 8000)]) for (const o of [.1, .9, null]) for (const p of [2, 7]) { const x = options(r, o, p, 30); expect(x).toHaveLength(3); expect(x.filter(k => k.best)).toHaveLength(1) }
  })
  it('o simulador usa as mesmas fases da ranqueada e do regulamento', () => {
    const c = content(), s = c.entry('guia/simulador-de-zona')!.data.sim, t = c.entry('guia/dano-e-previsao')!.body[0] as any; expect(s.shrink).toHaveLength(9); expect(s.dps).toHaveLength(9)
    expect(t.rows.map((r: string[]) => parseFloat(r[1].replace(',', '.')))).toEqual(s.dps)
  })
  it('peças: só as que encaixam ficam ao trocar de arma', () => {
    const parts = content().entries('attachment') as any[]; expect(partsFor(parts, 'arma/m416', 'grip').length).toBeGreaterThan(3); for (const s of PART_SLOTS) for (const p of partsFor(parts, 'arma/kar98k', s)) expect(p.data.variants.some((v: any) => v.weapons.includes('arma/kar98k'))).toBe(true)
    const g = swapGun({ w: 'arma/m416', parts: { muzzle: 'acessorio/muzzle-brake', grip: 'acessorio/vertical-foregrip' } }, 'arma/akm', parts); expect(g).toEqual({ w: 'arma/akm', parts: { muzzle: 'acessorio/muzzle-brake' } })
  })
  it('avisos de dupla e de squad', () => {
    const c = content(), w = (id: string) => c.entry(id) as any, P = (role: string, a: string, b = '') => ({ name: '', role, w: [a, b] as [string, string] }), S = (...players: any[]) => ({ id: 'squad-1', at: '', name: '', players })
    expect(loadoutNotes([w('arma/m416'), w('arma/vector')]).join()).toContain('Duas automáticas'); expect(loadoutNotes([w('arma/m416'), w('arma/kar98k')])).toEqual([]); expect(loadoutNotes([w('arma/sks'), w('arma/awm')]).join()).toContain('perto'); expect(loadoutNotes([w('arma/m416'), undefined])).toEqual([])
    const bad = squadNotes(S(P('entry', 'arma/m416'), P('entry', 'arma/scar-l'), P('', 'arma/aug-a3'), P('', '')), id => id ? w(id) : undefined, () => 'Quem entra').filter(n => !n.ok).map(n => n.text).join(' '); for (const x of ['Ninguém decide', 'Ninguém apoia', 'mesma função', 'Sem arma', 'Ninguém tem DMR', '5.56mm']) expect(bad).toContain(x)
    expect(squadNotes(S(P('igl', 'arma/m416', 'arma/sks'), P('support', 'arma/akm', 'arma/vector')), w, x => x).every(n => n.ok)).toBe(true)
  })
  it('montagens persistem, exportam, recusam lixo; banco da 0.8.0 migra com backup', () => {
    const f = join(dir, 'user.db'), old = new DatabaseSync(f); for (const m of MIGRATIONS.slice(0, 4)) old.exec(m); old.exec("PRAGMA user_version=4; INSERT INTO favorites VALUES('arma/m416','2026-12-31T00:00:00.000Z')"); old.close()
    let u = user(); expect(u.backups().some(b => b.name.includes('antes-da-migracao'))).toBe(true); expect(u.state().favorites).toHaveLength(1)
    const at = '2026-12-31T10:00:00.000Z', L = { id: 'load-1', at, name: 'A', guns: [{ w: 'arma/m416', parts: { grip: 'acessorio/half-grip', lixo: 'x', muzzle: '../x' } }, { w: '', parts: { grip: 'acessorio/half-grip' } }] }, Q = { id: 'squad-1', at, name: 'B', players: [{ name: 'x', role: 'igl', w: ['arma/akm', 'nada'] }] }, A = { id: 'amostra-1', at, item: 'M416', unit: 'prédio', where: '', version: '44.2', n: 10, k: 3 }
    u.saveBuild('loadout', L); u.saveBuild('squad', Q); u.saveBuild('sample', A); u.close(); u = user(); const s = u.state()
    expect(s.loadouts[0].guns).toEqual([{ w: 'arma/m416', parts: { grip: 'acessorio/half-grip' } }, { w: '', parts: {} }]); expect(s.squads[0].players[0].w).toEqual(['arma/akm', '']); expect(s.samples).toEqual([A])
    for (const [k, v] of [['sample', { ...A, k: 11 }], ['sample', { ...A, n: -1 }], ['constructor', A], ['squad', { ...Q, players: [] }], ['loadout', { ...L, id: '../x' }]] as any) expect(() => u.saveBuild(k, v)).toThrow()
    expect(cleanSquad({ ...Q, players: Array(9).fill(Q.players[0]) })!.players).toHaveLength(4); expect(cleanLoadout(null)).toBeNull(); expect(cleanSample({ ...A, at: 'x' })).toBeNull()
    const out = u.export(); for (const id of ['load-1', 'squad-1', 'amostra-1']) u.deleteBuild(id); expect(u.state().samples).toEqual([]); u.import({ ...out, user: { ...out.user, samples: [...out.user.samples, { id: 'x' }] } }); expect(u.state()).toMatchObject({ loadouts: s.loadouts, squads: s.squads, samples: s.samples }); u.close()
  })
})

describe('assistente', () => {
  const TYPES = ['weapon', 'vehicle', 'map', 'lesson', 'update', 'spots', 'attachment', 'throwable', 'guide', 'drill'] as const
  let k: Knowledge
  const know = () => { const c = content(); return k = { entries: TYPES.flatMap(t => c.entries(t)) as any[], ballistics: c.document('ballistics') as any, rotation: c.document('rotation') as any, region: 'SA', now: new Date('2026-12-31T12:00:00Z') } }
  const ask = (q: string, d: 'simples' | 'tecnica' = 'simples') => answer(k, q, d)
  it('todo exemplo tem resposta com origem, nos dois modos, e todo atalho existe', () => {
    know(); const ids = new Set(k.entries.map(e => e.id)), areas = new Set(AREAS.map(a => a.id))
    for (const q of EXAMPLES.flatMap(g => g.items)) for (const d of ['simples', 'tecnica'] as const) {
      const a = ask(q, d); expect(a.found, q).toBe(true); expect(a.lead.length, q).toBeGreaterThan(20); expect(a.pieces.length, q).toBeGreaterThan(0); expect(a.used.length, q).toBeGreaterThan(0)
      for (const p of a.pieces) { expect(ids.has(p.from), `${q}: ${p.from}`).toBe(true); expect(a.used).toContain(p.from) }
      for (const o of a.open) { const [area, ...r] = o.path.split('/'); expect(areas.has(area), o.path).toBe(true); if (r.length) expect(ids.has(r.join('/')), o.path).toBe(true) }
      expect(JSON.stringify(a)).not.toMatch(/undefined|NaN|\[object/)
    }
  })
  it('perguntas sugeridas em seguida também têm resposta', () => {
    know(); for (const q of EXAMPLES.flatMap(g => g.items)) { const a = ask(q); for (const f of a.follow) expect(answer(k, f, 'simples', a.ctx).found, `${q} > ${f}`).toBe(true) }
  })
  it('recusa o que a base não tem, em vez de inventar', () => {
    know(); for (const q of ['Qual a capital da França?', 'Qual a sensibilidade do TGLTN?', 'Quanto custa o battle pass?', 'xyzabc', '???', '']) { const a = ask(q); if (q && q !== '???') expect(a.found, q).toBe(false); expect(a.pieces.filter(() => !a.found), q).toEqual([]) }
    expect(ask('Qual a sensibilidade do TGLTN?').lead).toContain('"TGLTN"'); expect(ask('O que mudou na 45.1?').found).toBe(false); const loot = ask('Qual a chance de achar uma AWM?'); expect(loot.missing.join()).toContain('Taxas oficiais'); expect(JSON.stringify(loot.pieces)).not.toMatch(/\d%/)
  })
  it('separa fato de recomendação e explica o motivo', () => {
    know(); const n = (q: string) => new Set(ask(q).pieces.map(p => p.nature)); expect(n('Qual é a melhor estratégia para pousar em Pochinki?')).toContain('recomendacao'); expect(n('Quanto dura a fase 3 da ranqueada?')).toEqual(new Set(['fato'])); expect(n('AKM ou Beryl?')).toContain('conta')
    for (const q of EXAMPLES[0].items) expect(ask(q).pieces.some(p => p.nature === 'recomendacao' && p.why), q).toBe(true)
  })
  it('números saem da base: dano, pontos e tempos', () => {
    know(); const g = k.ballistics!, a = ask('Quantos tiros de AKM para derrubar com colete 2 a 100 m?'), s = shoot(g, g.guns['arma/akm'], { zone: 'tronco', m: 100, vest: 2, helmet: 0 } as any); expect(a.lead).toContain(`${s.hits} tiros`)
    expect(ask('Quantos pontos valem o 3º lugar e 4 abates?').lead).toContain('9'); expect(ask('dano da zona na fase 7 do campeonato').lead).toContain('10 de dano')
  })
  it('entende a pergunta seguinte pelo que veio antes', () => {
    know(); const a = ask('Como fazer uma rotação segura em Miramar?'), b = answer(k, 'E em Erangel?', 'simples', a.ctx); expect(b.topic).toBe('Rotação em Erangel')
    const c = ask('Quantos tiros de AKM a 100 m?'), d = answer(k, 'E a 300 m?', 'simples', c.ctx); expect(d.lead).toContain('300 m'); expect(d.ctx.weapons).toEqual(['arma/akm'])
  })
  it('avisa quando uma nota nova cita a ficha', () => {
    know(); k.unread = new Map([['arma/m416', ['45.1']]]); expect(ask('M416').warnings.join()).toContain('45.1'); expect(ask('AKM').warnings.join()).not.toContain('45.1')
  })
  it('escopetas entram na mochila e na dupla', () => {
    const c = content(), w = (id: string) => c.entry(id) as any; expect(loadoutNotes([w('arma/s12k'), w('arma/kar98k')])).toEqual([]); know(); expect(ask('quantas balas levar de s12k').lead).toContain('12 Gauge')
  })
})
describe('verificação de atualizações', () => {
  const site = (...l: [number, string][]) => `<script>window.__NUXT__=(function(){return {list:[${l.map(([id, t]) => `{postId:${id},category:a,displayStartTime:"2027-01-12 06:00:00",thumb:"x",title:"${t}",summary:"Patch Notes - Update 1.1"}`).join()}]}})</script>`
  const steam = (...t: string[]) => JSON.stringify({ appnews: { newsitems: t.map(title => ({ title, date: 1800000000, url: 'https://steamstore-a.akamaihd.net/x' })) } })
  it('lê as duas listas e ignora o que não é nota de atualização', () => {
    expect(readSite(site([12, 'Patch Notes - Update 45.1'], [11, 'Patch Report - Update 45.1'], [10, 'Patch Notes - Update 44.2'])).map(n => [n.version, n.url, n.at])).toEqual([['45.1', 'https://pubg.com/en/news/12', '2027-01-12T06:00:00.000Z'], ['44.2', 'https://pubg.com/en/news/10', '2027-01-12T06:00:00.000Z']])
    expect(readSteam(steam('Patch Notes - Update 45.10', 'Patch Notes - Update 45.2', 'Weekly Bans')).map(n => n.version)).toEqual(['45.10', '45.2'])
    expect(() => readSite('<html>manutenção</html>')).toThrow(/formato/); expect(() => readSteam('{}')).toThrow(/formato/); expect(() => readSteam('<html>')).toThrow()
  })
  it('acha a nota nova e o buraco no meio, mas não cobra as antigas', () => {
    const n = joinNotes(readSite(site([5, 'Patch Notes - Update 45.1'], [4, 'Patch Notes - Update 44.2'], [3, 'Patch Notes - Update 44.1'], [1, 'Patch Notes - Update 41.2'])), readSteam(steam('Patch Notes - Update 45.2', 'Patch Notes - Update 45.1')))
    expect(missingFrom(n, ['44.2', '43.2']).map(x => x.version)).toEqual(['45.2', '45.1', '44.1']); expect(n.find(x => x.version === '45.1')!.url).toContain('pubg.com'); expect(n[0].url).toContain('steampowered')
  })
  it('procura os itens pelo nome, sem confundir aparência ou parte de palavra', () => {
    const l = noteLines('<nav>AKM</nav><div>GO BACK TO LIST</div><p>The M416&nbsp;damage is lower.</p><p>AWM skins are on sale</p><li>Vans are faster</li><p>Pansy</p><h2>Bug Fixes</h2><p>Fixed an issue with SKS</p><script>Groza</script>'), e = (id: string, title: string) => ({ id, title, type: 'weapon' as const })
    expect(mentionsIn(l, [e('a', 'M416'), e('b', 'AWM'), e('c', 'Van'), e('d', 'Pan'), e('e', 'SKS'), e('f', 'AKM'), e('g', 'Groza')])).toEqual(['a', 'c'])
  })
  it('só abre endereço oficial', () => { for (const u of ['https://pubg.com/en/news/1', 'https://store.steampowered.com/news/app/578080']) expect(isOfficial(u)).toBe(true); for (const u of ['http://pubg.com/', 'https://pubg.com.evil.io/', 'file:///c:/x', 'https://evil.io/pubg.com', null]) expect(isOfficial(u)).toBe(false) })
  const check = (version: string): CheckResult => ({ at: '2027-01-13T00:00:00.000Z', origins: { site: 'ok', steam: 'ok' }, latest: null, missing: [{ version, title: '', url: 'https://pubg.com/en/news/1', at: null, mentions: ['arma/m416'] }] })
  it('o aviso some quando a base recebe a nota', () => { const u = content().updates(); expect([...unreadBy(check('45.1'), u)]).toEqual([['arma/m416', ['45.1']]]); expect(pendingOf(check('44.2'), u)).toEqual([]); expect(unreadBy(null, u).size).toBe(0) })
  it('resultado e perguntas persistem; banco da 0.9.0 migra com backup', () => {
    const f = join(dir, 'user.db'), old = new DatabaseSync(f); for (const m of MIGRATIONS.slice(0, 5)) old.exec(m); old.exec("PRAGMA user_version=5; INSERT INTO favorites VALUES('arma/m416','2026-12-31T00:00:00.000Z')"); old.close()
    let u = user(); expect(u.backups().some(b => b.name.includes('antes-da-migracao'))).toBe(true); expect(u.state()).toMatchObject({ check: null, questions: [], settings: { autoCheck: false } }); expect(u.state().favorites).toHaveLength(1)
    for (let i = 0; i < 25; i++) u.saveQuestion(`p${i}`); u.saveQuestion('p20'); u.saveCheck(check('45.1')); u.saveCheck(check('45.2')); u.close(); u = user(); const s = u.state()
    expect(s.questions).toHaveLength(20); expect(s.questions[0].q).toBe('p20'); expect(s.check!.missing[0].version).toBe('45.2')
    const out = u.export(); u.clearQuestions(); expect(u.state().questions).toEqual([]); u.import({ ...out, user: { ...out.user, questions: [...out.user.questions, { q: 5 }, null] } }); expect(u.state().questions).toHaveLength(20); u.close()
  })
})

describe('coleções', () => {
  const A = { t: 'ficha', id: 'arma/m416' } as const, B = { t: 'marca', id: 'marca-1' } as const, C = { t: 'rota', id: 'rota-1' } as const
  it('põe, tira e muda a ordem sem repetir', () => {
    let c = newCollection('Miramar'); expect(cleanCollection(c)).toEqual(c)
    for (const i of [A, B, C]) c = toggleItem(c, i); expect(c.items).toEqual([A, B, C]); expect(moveItem(c, C, A).items).toEqual([C, A, B]); expect(moveItem(c, A, C).items).toEqual([B, C, A]); expect(moveItem(c, A, { t: 'squad', id: 'nada' })).toBe(c)
    c = toggleItem(c, B); expect(hasItem(c, B)).toBe(false); expect(hasItem(c, { t: 'rota', id: 'marca-1' })).toBe(false)
  })
  it('limpa o que vem estragado', () => {
    const base = { ...newCollection('x'), items: [A, A, { t: 'script', id: 'a' }, { t: 'ficha', id: '../../x y' }, null, B] }
    expect(cleanCollection(base)!.items).toEqual([A, B]); expect(cleanCollection({ ...base, items: 'nada' })).toBeNull(); expect(cleanCollection({ ...base, id: '../x' })).toBeNull()
    expect(cleanCollection({ ...base, name: 'n'.repeat(500), note: 'o'.repeat(9000), items: Array.from({ length: 900 }, (_, i) => ({ t: 'ficha', id: 'arma/a' + i })) })).toMatchObject({ name: 'n'.repeat(60), note: 'o'.repeat(2000), items: { length: MAX_ITEMS } })
  })
  it('continuam depois de fechar, exportar, apagar e importar', () => {
    let u = user(); const c = { ...newCollection('Ranqueada'), note: 'levar fumaça', items: [A, B] }
    u.saveBuild('collection', c); u.close(); u = user(); expect(u.state().collections).toEqual([c])
    const out = JSON.parse(JSON.stringify(u.export())); u.deleteBuild(c.id); expect(u.state().collections).toEqual([]); u.import({ ...out, user: { ...out.user, collections: [...out.user.collections, { id: 1 }] } }); expect(u.state().collections).toEqual([c])
    const { collections: _, ...old } = out.user; u.import({ ...out, user: old }); expect(u.state().collections).toEqual([c]); u.close()
  })
  it('tamanho da interface só aceita os valores oferecidos', () => { expect(cleanSettings({ scale: 110 })).toEqual({ scale: 110 }); for (const scale of [0, 1000, '110', null]) expect(cleanSettings({ scale })).toEqual({}) })
})

describe('busca pelo nome exato', () => {
  it.each([['zona azul', 'guia/zona-azul'], ['Zona Azul', 'guia/zona-azul'], ['flanco', 'guia/flanco'], ['m416', 'arma/m416'], ['erangel', 'mapa/erangel']])('%s abre a própria ficha', (q, id) => { expect(content().search(q)[0].id).toBe(id) })
})

describe('atualização do Atlas', () => {
  const sha = 'a'.repeat(64), rel = (p: any = {}, a: any = {}) => ({ tag_name: 'v1.2.0', draft: false, prerelease: false, published_at: '2027-01-02T00:00:00Z', body: 'Oi\n\n- **Um** `x`\n- Dois\n\n### Limites conhecidos\n- Não entra', assets: [{ name: 'outro.zip' }, { name: 'PUBG-Atlas-Setup-1.2.0.exe', size: 10, digest: 'sha256:' + sha, browser_download_url: FILES + 'v1.2.0/PUBG-Atlas-Setup-1.2.0.exe', ...a }], ...p })
  it.each([['1.1.0', '1.0.0'], ['1.10.0', '1.9.9'], ['2.0.0', '1.99.0'], ['1.0.0', '1.0.0-beta.2'], ['1.0.0-beta.10', '1.0.0-beta.2'], ['v1.0.1', '1.0.0']])('%s é mais nova que %s', (a, b) => { expect(compareApp(a, b)).toBeGreaterThan(0); expect(compareApp(b, a)).toBeLessThan(0) })
  it('igual ou ilegível não é mais nova', () => { expect(compareApp('1.0.0', 'v1.0.0')).toBe(0); expect(compareApp('lixo', '1.0.0')).toBe(0) })
  it('lê a versão, o arquivo e as novidades', () => { expect(readRelease(rel())).toEqual({ version: '1.2.0', at: '2027-01-02T00:00:00Z', notes: ['Um x', 'Dois'], url: FILES + 'v1.2.0/PUBG-Atlas-Setup-1.2.0.exe', size: 10, sha256: sha }) })
  it('recusa o que não dá para conferir', () => {
    for (const a of [{ digest: null }, { digest: 'sha256:abc' }, { size: 0 }, { size: 5e9 }, { name: 'virus.exe' }, { browser_download_url: 'https://exemplo.com/PUBG-Atlas-Setup-1.2.0.exe' }, { browser_download_url: 'https://github.com/outra/pessoa/releases/download/a.exe' }]) expect(() => readRelease(rel({}, a))).toThrow()
    for (const p of [{ tag_name: 'nova' }, { draft: true }, { prerelease: true }, { assets: null }]) expect(() => readRelease(rel(p))).toThrow(); expect(() => readRelease(null)).toThrow()
  })
})
