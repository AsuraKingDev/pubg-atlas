// Monta uma partida no formato documentado da API (documentation.pubg.com), com números inventados só para teste.
export const SIZE = 816000
export function telemetry({ from, to, me = null, people = 20, noise = 0 }) {
  const t0 = Date.parse('2027-01-01T12:00:00Z'), D = s => new Date(t0 + s * 1000).toISOString(), P = (x, y, z = 150000) => ({ x: x * SIZE, y: y * SIZE, z })
  const who = i => i === 0 && me ? me : `account.p${i}`, C = (i, loc) => ({ name: 'nao-guardar-' + i, teamId: Math.floor(i / 4) + 1, health: 100, location: loc, ranking: 0, accountId: who(i) })
  const plane = { vehicleType: 'TransportAircraft', vehicleId: 'DummyTransportAircraft_C' }, ev = [{ _T: 'LogMatchDefinition', _D: D(-90) }, { _T: 'LogPlayerPosition', _D: D(-30), common: { isGame: 0 }, character: C(1, P(.1, .9)), vehicle: null }, { _T: 'LogMatchStart', _D: D(0), common: { isGame: .1 }, mapName: 'Baltic_Main' }]
  for (let s = 0; s <= 60; s += 10) for (let i = 0; i < 4; i++) { const f = s / 60 - .05; ev.push({ _T: 'LogPlayerPosition', _D: D(s + i * .2), common: { isGame: .1 }, character: C(i, P(from[0] + (to[0] - from[0]) * (f + i * .2 / 60) + noise * Math.sin(s + i), from[1] + (to[1] - from[1]) * (f + i * .2 / 60) + noise * Math.cos(s + i))), vehicle: plane }) }
  for (let i = 0; i < people; i++) ev.push({ _T: 'LogParachuteLanding', _D: D(90 + i), common: { isGame: .5 }, character: C(i, P(i < 7 ? .5 + i * .003 : .1 + i * .03, .5, 100)), distance: 100 })
  ev.push({ _T: 'LogParachuteLanding', _D: D(95), common: { isGame: .5 }, character: { ...C(1, P(.5, .5)), accountId: 'ai.123' } }, { _T: 'LogParachuteLanding', _D: D(700), common: { isGame: 3 }, character: C(5, P(.9, .9)) })
  for (const [s, r] of [[90, .25], [100, .25], [600, .12]]) ev.push({ _T: 'LogGameStatePeriodic', _D: D(s), common: { isGame: 1 }, gameState: { poisonGasWarningPosition: P(.5, .4, 0), poisonGasWarningRadius: r * SIZE } })
  // Outro avião no meio da partida, na volta de quem morreu: não é a rota do começo.
  ev.push({ _T: 'LogPlayerPosition', _D: D(620), common: { isGame: 2 }, character: C(3, P(.95, .05)), vehicle: plane })
  if (me) ev.push({ _T: 'LogPlayerPosition', _D: D(200), common: { isGame: 1 }, character: C(0, P(.52, .51, 100)), vehicle: null },
    { _T: 'LogPlayerKillV2', _D: D(300), common: { isGame: 1 }, killer: C(0, P(.5, .5)), victim: C(9, P(.53, .5)) }, { _T: 'LogPlayerKillV2', _D: D(800), common: { isGame: 2 }, killer: C(8, P(.4, .4)), victim: C(0, P(.45, .42)) })
  return ev
}
