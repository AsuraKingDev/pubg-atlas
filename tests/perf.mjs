// Mede o aplicativo real: abertura, troca de tela, ações e memória, com uma conta nova e com uma conta cheia.
// Uso: node tests/perf.mjs [caminho do .exe empacotado]. Falha se passar dos limites abaixo.
import { mkdtempSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron } from 'playwright-core'
import electronPath from 'electron'

const exe = process.argv[2], LIMIT = { abrir: 2500, trocar: 160, salvar: 60, buscar: 25, memoria: 700 }
const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1], at = i => new Date(Date.UTC(2026, 0, 1) + i * 3.6e6).toISOString()
async function open(data) {
  const env = { ...process.env, ATLAS_USER_DATA: data, ATLAS_UPDATE_API: 'http://127.0.0.1:9/' }; delete env.ELECTRON_RUN_AS_NODE
  const t = Date.now(), app = await _electron.launch({ executablePath: exe ?? electronPath, args: exe ? [] : ['.'], env }), page = await app.firstWindow(); await page.waitForSelector('main h1'); return { app, page, ms: Date.now() - t }
}
/** Conta de quem usa há anos: muitas notas, marcas, treinos e partidas. */
function fill(file) {
  const db = new DatabaseSync(file), all = s => db.prepare(s), put = (t, n, f) => { const st = all(`INSERT OR REPLACE INTO ${t} VALUES(${Array(f(0).length).fill('?').join()})`); for (let i = 0; i < n; i++) st.run(...f(i)) }
  db.exec('BEGIN')
  put('notes', 250, i => [`arma/n${i}`, 'Anotação longa. '.repeat(60), at(i)]); put('history', 300, i => [`arma/h${i}`, at(i)])
  const id = (p, i) => `${p}-${String(i).padStart(5, '0')}`, pts = n => Array.from({ length: n }, (_, k) => ({ x: .1 + .8 * k / n, y: .3 + .3 * Math.sin(k) }))
  put('marks', 400, i => { const m = { id: id('m', i), map: 'erangel', kind: 'loot', x: (i % 20) / 21 + .03, y: Math.floor(i / 20) / 21 + .03, name: `Ponto ${i}`, note: '', at: at(i) }; return [m.id, m.map, JSON.stringify(m), m.at] })
  put('routes', 60, i => { const r = { id: id('r', i), map: 'miramar', kind: 'pe', name: `Rota ${i}`, note: '', points: pts(30), at: at(i) }; return [r.id, r.map, JSON.stringify(r), r.at] })
  put('matches', 600, i => { const m = { id: id('p', i), at: at(i), map: 'erangel', mode: 'ranqueada', place: i % 16 + 1, kills: i % 7, moments: [], note: 'Observação da partida. '.repeat(8) }; return [m.id, JSON.stringify(m), m.at] })
  db.exec('COMMIT'); db.close()
}
async function measure(name, page, app, ms) {
  await page.evaluate(() => { window.__long = []; new PerformanceObserver(l => window.__long.push(...l.getEntries().map(e => Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }) })
  const r = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), nav = {}, go = async h => { await wait(120); const t = performance.now(); location.hash = '#/' + h; await new Promise(r => setTimeout(r)); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return performance.now() - t }
    document.documentElement.dataset.motion = 'off'
    for (const h of ['enciclopedia', 'armas', 'armas/arma/m416', 'mapas/mapa/erangel', 'drops', 'mochila', 'academia', 'competitivo', 'ferramentas/guia/comparador', 'assistente', 'atualizacoes', 'favoritos', 'painel']) nav[h] = Math.round(await go(h))
    const times = async (n, f) => { const l = []; for (let i = 0; i < n; i++) { const t = performance.now(); await f(i); l.push(performance.now() - t) } return l }
    return { nav, save: await times(30, i => window.atlas.setFavorite('arma/m416', i % 2 === 0)), find: await times(20, i => window.atlas.search(['recuo da beryl', 'carro em rondo', 'zona azul', 'melhor sniper'][i % 4])) }
  })
  const mem = await app.evaluate(({ app }) => Math.round(app.getAppMetrics().reduce((s, p) => s + p.memory.workingSetSize, 0) / 1024))
  const out = { abrir: ms, trocar: mid(Object.values(r.nav)), salvar: +mid(r.save).toFixed(1), buscar: +mid(r.find).toFixed(1), memoria: mem }
  console.log(name, JSON.stringify(out), '\n  telas', JSON.stringify(r.nav), '\n  travadas > 50 ms', JSON.stringify(await page.evaluate(() => window.__long)))
  for (const k in LIMIT) if (out[k] > LIMIT[k]) { console.log(`  ACIMA DO LIMITE: ${k} ${out[k]} > ${LIMIT[k]}`); process.exitCode = 1 }
}
const data = mkdtempSync(join(tmpdir(), 'atlas-perf-'))
let x = await open(data); console.log('primeira abertura, com criação da base:', x.ms, 'ms'); await x.page.evaluate(() => window.atlas.saveSettings({ intro: 'desligada' })); await x.app.close()
const again = async () => { const l = []; for (let i = 0; i < 3; i++) { x = await open(data); l.push(x.ms); if (i < 2) await x.app.close() } return mid(l) }
await measure('conta nova ', (await again(), x.page), x.app, x.ms); await x.app.close()
fill(join(data, 'user.db')); const ms = await again(); await measure('conta cheia', x.page, x.app, ms); await x.app.close()
