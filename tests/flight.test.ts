import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { cleanFlown, fitFlight, gap, groupFlights, heading, readTelemetry, repeated, toRow, type Flown } from '../src/shared/flight'
import { cleanSettings, UserDb } from '../src/main/db/user'
import { SIZE, telemetry } from './partida.mjs'

const at = (x: number, y: number) => ({ x, y }), ME = 'account.eu'
const sample = (id: string, o = {}): Flown => ({ id, map: 'erangel', at: '2027-01-01T12:00:00Z', type: 'official', mode: 'squad', origin: 'amostra', a: at(0, .2), b: at(1, .8), landings: [[.5, .5, 0]], me: null, ...o })

test('a rota sai dos pontos do avião, no sentido do voo e até as bordas', () => {
  const r = readTelemetry(telemetry({ from: [0, .2], to: [1, .8] }), SIZE, null)
  expect(r.a!.x).toBeCloseTo(0, 2); expect(r.a!.y).toBeCloseTo(.2, 2); expect(r.b!.x).toBeCloseTo(1, 2); expect(r.b!.y).toBeCloseTo(.8, 2)
  const back = readTelemetry(telemetry({ from: [1, .8], to: [0, .2] }), SIZE, null)
  expect(back.a!.x).toBeCloseTo(1, 2); expect(back.b!.y).toBeCloseTo(.2, 2)
  const up = readTelemetry(telemetry({ from: [.3, 1], to: [.3, 0], noise: .001 }), SIZE, null)
  expect(up.a!.y).toBe(1); expect(up.a!.x).toBeCloseTo(.3, 2); expect(up.b!.y).toBe(0)
})
test('ponto solto é ignorado e uma nuvem de pontos não vira rota', () => {
  const line = Array.from({ length: 12 }, (_, i) => ({ x: i / 12, y: .5, t: i }))
  const r = fitFlight([...line, { x: .5, y: .9, t: 5 }])!
  expect(r[0]).toEqual(at(0, .5)); expect(r[1]).toEqual(at(1, .5))
  expect(fitFlight(Array.from({ length: 20 }, (_, i) => ({ x: i * 37 % 20 / 20, y: i * 53 % 19 / 19, t: i })))).toBeNull()
  expect(fitFlight(line.slice(0, 3))).toBeNull(); expect(fitFlight(line.map(p => ({ ...p, x: .5 })))).toBeNull()
  expect(fitFlight(line.map(p => ({ ...p, t: 1 })))).toBeNull()
})
test('minha partida traz pouso, abates, morte e círculos, e nenhum nome', () => {
  const r = readTelemetry(telemetry({ from: [0, .2], to: [1, .8], me: ME }), SIZE, ME)
  expect(r.landings).toHaveLength(19) // 20 pessoas menos eu; bot e segundo salto não contam
  expect(r.landings.filter(l => l[2])).toHaveLength(3)
  expect(r.me!.land).toEqual([.5, .5]); expect(r.me!.kills_at).toEqual([[300, .53, .5]]); expect(r.me!.death).toEqual([800, .45, .42]); expect(r.me!.circles).toHaveLength(2)
  expect(JSON.stringify(r)).not.toMatch(/nao-guardar|account/)
  // Fora do time e a até 200 m: pessoas 4 a 6 (98 a 147 m), 13 (82 m) e 14 (163 m).
  expect(toRow(sample('partida-1', { origin: 'minha', landings: r.landings, me: { ...r.me!, place: 3, kills: 1, damage: 10, survived: 800 } }), SIZE).me!.near).toBe(5)
  expect(() => readTelemetry({ errors: [] }, SIZE, null)).toThrow()
})
test('rotas parecidas viram uma linha real, com os dois sentidos contados', () => {
  const rows = [['a', 0, .2, 1, .8], ['b', 0, .22, 1, .81], ['c', 0, .18, 1, .79], ['d', 1, .8, 0, .21], ['e', .5, 0, .5, 1], ['f', .52, 0, .5, 1], ['g', 0, .95, .9, 1]].map(([id, x, y, X, Y]) => ({ id: id as string, a: at(x as number, y as number), b: at(X as number, Y as number) }))
  const r = repeated([...rows, { id: 'sem', a: null, b: null }])
  expect(r.total).toBe(7); expect(r.single).toBe(1); expect(r.groups.map(g => [g.n, g.back])).toEqual([[3, 1], [2, 0]])
  for (const g of r.groups) expect(rows.some(x => gap(x, g) === 0)).toBe(true)
  expect([r.groups[0].from, r.groups[0].to]).toEqual(['noroeste', 'sudeste']); expect([r.groups[1].from, r.groups[1].to]).toEqual(['norte', 'sul'])
  // A linha segue o sentido mais comum mesmo quando a rota central voou ao contrário.
  const flip = groupFlights([{ id: '1', a: at(1, .5), b: at(0, .5) }, { id: '2', a: at(0, .46), b: at(1, .46) }, { id: '3', a: at(0, .54), b: at(1, .54) }])
  expect(flip).toHaveLength(1); expect(flip[0]).toMatchObject({ n: 2, back: 1, a: at(0, .5), b: at(1, .5), from: 'oeste', to: 'leste' })
  // A ordem de chegada não muda o resultado.
  expect(repeated([...rows].reverse())).toEqual(repeated(rows)); expect(repeated([]).groups).toEqual([])
})
test('mesma direção em lados opostos do mapa são rotas diferentes', () => {
  expect(groupFlights([{ id: '1', a: at(0, .2), b: at(1, .2) }, { id: '2', a: at(0, .8), b: at(1, .8) }])).toHaveLength(2)
  expect([at(.5, 0), at(1, 0), at(1, .5), at(1, 1), at(.5, 1), at(0, 1), at(0, .5), at(0, 0)].map(p => heading(at(.5, .5), p))).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
})
test('mil partidas são agrupadas sem travar a tela', () => {
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
  const rows = Array.from({ length: 1000 }, (_, i) => ({ id: String(i), a: at(0, rnd()), b: at(1, rnd()) })), t = performance.now(), g = groupFlights(rows)
  expect(g.reduce((n, x) => n + x.n + x.back, 0)).toBe(1000); expect(performance.now() - t).toBeLessThan(1500)
})
test('partidas importadas são guardadas, exportadas e sobrevivem a registro estragado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-voo-')), db = new UserDb(join(dir, 'u.db'), join(dir, 'b'))
  const r = readTelemetry(telemetry({ from: [0, .2], to: [1, .8], me: ME }), SIZE, ME), mine = sample('partida-minha', { origin: 'minha', me: { ...r.me!, place: 3, kills: 1, damage: 10, survived: 800 } })
  db.saveFlown(sample('partida-1')); db.saveFlown(mine)
  expect(() => db.saveFlown({ id: 'x' })).toThrow(); expect(cleanFlown(sample('partida-2', { origin: 'minha' }))).toBeNull(); expect(cleanFlown(sample('partida-2', { a: at(0, 9) }))).toMatchObject({ a: null, b: null })
  const out: any = JSON.parse(JSON.stringify(db.export())); expect(out.flown).toHaveLength(2); expect(db.state()).not.toHaveProperty('flown')
  db.clearFlown(); expect(db.flown()).toEqual([])
  out.flown.push({ id: 'ruim' }); db.import(out); expect(db.flown()).toHaveLength(2)
  out.flown = [sample('partida-minha')]; db.import(out); expect(db.flownIds().get('partida-minha')).toBe('minha')
  db.close()
  expect(cleanSettings({ player: 'Nome_1-a', shard: 'kakao' })).toEqual({ player: 'Nome_1-a', shard: 'kakao' }); expect(cleanSettings({ player: 'a b', shard: 'x' })).toEqual({})
})
