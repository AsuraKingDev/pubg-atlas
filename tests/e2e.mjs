// Teste do aplicativo real: navegação, busca, persistência, backup e desempenho.
// Uso: node tests/e2e.mjs [caminho do .exe empacotado]
// Roda doze partes independentes, cinco por vez, cada uma com seus próprios dados: 1 leitura, 2 dados do jogador e mapas, 3 treino, 4 competitivo, 5 ferramentas, 6 assistente e atualizações, 7 coleções, teclado e janela, 8 a 10 revisão de todas as telas em três tamanhos, 11 atualização do Atlas.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { _electron } from 'playwright-core'
import electronPath from 'electron'
import { telemetry } from './partida.mjs'

const exe = process.argv[2], part = +(process.env.ATLAS_PART ?? 0)
if (!part) {
  const run = n => new Promise(ok => { let out = ''; const c = spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, ATLAS_PART: String(n) } }); for (const o of [c.stdout, c.stderr]) o.on('data', d => { out += d }); c.on('close', code => { console.log(`parte ${n}\n${out}`); ok(code) }) })
  const queue = [7, 12, 11, 2, 3, 4, 5, 6, 8, 9, 10, 1]; let bad = 0
  // Cinco janelas por vez: mais que isso disputa o processador e atrapalha as medidas de tempo.
  await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) if (await run(queue.shift()) !== 0) bad = 1 })); process.exit(bad)
}
const data = mkdtempSync(join(tmpdir(), 'atlas-e2e-'))
const shots = process.env.ATLAS_SHOTS ?? join(data, 'telas')
mkdirSync(shots, { recursive: true })
const errors = []
// Parte 6: um servidor local faz o papel do site oficial e da Steam. Nenhum teste depende da internet.
const web = { mode: 'nova', hits: 0 }, server = part === 6 && createServer((q, r) => {
  web.hits++
  const list = l => l.map(([id, v]) => `{postId:${id},displayStartTime:"2027-01-12 06:00:00",title:"Patch Notes - Update ${v}"}`).join()
  const base = [[7, '44.2'], [6, '44.1'], [5, '43.2'], [4, '43.1'], [3, '42.3'], [2, '42.2'], [1, '42.1'], [9, '41.2']]
  if (web.mode === 'fora' || (web.mode === 'steam-fora' && q.url === '/steam')) { r.statusCode = 503; return r.end() }
  if (q.url === '/lista') return r.end(`<script>window.__NUXT__={list:[${list(web.mode === 'nova' ? [[8, '45.1'], ...base] : base)}]}</script>`)
  if (q.url === '/steam') return r.end(JSON.stringify({ appnews: { newsitems: (web.mode === 'nova' ? ['45.1', '44.2'] : ['44.2']).map(v => ({ title: `Patch Notes - Update ${v}`, date: 1799733600 })) } }))
  if (q.url === '/8') return r.end('<div>GO BACK TO LIST</div><p>M416 damage was reduced.</p><p>Rondo has new roads.</p><p>AWM skin set</p><h2>Bug Fixes</h2><p>SKS</p>')
  r.statusCode = 404; r.end()
})
if (server) await new Promise(ok => server.listen(0, '127.0.0.1', ok))
const at = server && `http://127.0.0.1:${server.address().port}`
// Parte 11: o mesmo para o GitHub. O instalador é um programa de teste que só anota com quais opções foi aberto.
const gh = { mode: 'nova', hits: 0 }, ran = join(data, 'instalador-abriu.txt'); let fake, hub
if (part === 11) {
  const src = join(data, 'f.cs'), out = join(data, 'f.exe'); writeFileSync(src, `class F { static void Main(string[] a) { System.IO.File.WriteAllText(@"${ran}", string.Join(" ", a)); } }`)
  execFileSync(join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'), ['/nologo', '/target:winexe', '/out:' + out, src]); fake = Buffer.concat([readFileSync(out), Buffer.alloc(3_000_000)])
  hub = createServer((q, r) => {
    const me = `http://127.0.0.1:${hub.address().port}/`, v = gh.mode === 'igual' ? '0.0.1' : '9.9.9', name = `PUBG-Atlas-Setup-${v}.exe`
    if (q.url === '/latest') { gh.hits++; if (gh.mode === 'fora') { r.statusCode = 503; return r.end() } return r.end(JSON.stringify({ tag_name: 'v' + v, draft: false, prerelease: false, published_at: '2027-02-01T00:00:00Z', body: '- Mapa novo de teste\r\n- Correções', assets: [{ name, size: fake.length, digest: 'sha256:' + createHash('sha256').update(fake).digest('hex'), browser_download_url: me + name }] })) }
    r.setHeader('Content-Length', fake.length); if (gh.mode === 'trocado') { const b = Buffer.from(fake); b[500] ^= 1; return r.end(b) } if (gh.mode === 'cai') { r.write(fake.subarray(0, 900_000)); return setTimeout(() => r.destroy(), 200) }
    if (gh.mode !== 'lento') return r.end(fake); let at = 0; const t = setInterval(() => { r.write(fake.subarray(at, at += 100_000)); if (at >= fake.length) { clearInterval(t); r.end() } }, 200); r.on('close', () => clearInterval(t))
  }); await new Promise(ok => hub.listen(0, '127.0.0.1', ok))
}
// Parte 12: o mesmo para a API do PUBG, com partidas inventadas no formato documentado.
const pubg = { mode: 'ok', auth: [], open: 0 }, KEY = 'teste.chave.local'; let game
if (part === 12) {
  const own = Array.from({ length: 6 }, (_, i) => `minha-00${i}`), other = Array.from({ length: 40 }, (_, i) => `amostra-${i}`), rel = l => ({ matches: { data: l.map(id => ({ type: 'match', id })) } })
  game = createServer((q, r) => {
    const me = `http://127.0.0.1:${game.address().port}`, u = new URL(q.url, me), id = u.pathname.split('/').pop(), send = o => r.end(JSON.stringify(o)), n = +id.match(/\d+$/)?.[0]
    const limited = /players|samples/.test(u.pathname); if (limited) pubg.auth.push(q.headers.authorization); else if (q.headers.authorization) pubg.open++
    if (pubg.mode === 'chave') { r.statusCode = 401; return send({}) }
    if (pubg.mode === 'espera' && limited) { pubg.mode = 'ok'; r.statusCode = 429; r.setHeader('X-RateLimit-Reset', String(Math.floor(Date.now() / 1000) + 1)); return r.end() }
    if (u.pathname.endsWith('/players')) { if (u.searchParams.get('filter[playerNames]') !== 'Jogador_1') { r.statusCode = 404; return send({}) } return send({ data: [{ id: 'account.eu', relationships: rel(own) }] }) }
    if (u.pathname.endsWith('/samples')) return send({ data: { type: 'sample', relationships: rel(other) } })
    if (u.pathname.includes('/matches/')) return send({ data: { id, attributes: { mapName: id === 'minha-005' ? 'Mapa_Novo' : n % 10 === 9 ? 'Desert_Main' : 'Baltic_Main', matchType: 'official', gameMode: 'squad', isCustomMatch: false, createdAt: `2026-12-${String(10 + n % 20).padStart(2, '0')}T20:00:00Z` } },
      included: [{ type: 'asset', attributes: { name: 'telemetry', URL: `${me}/tel/${id}` } }, { type: 'participant', attributes: { stats: { playerId: 'account.eu', winPlace: 4, kills: 2, damageDealt: 210.4, timeSurvived: 900 } } }] })
    if (u.pathname.startsWith('/tel/')) {
      if (pubg.mode === 'quebra') return r.end('{"x":')
      const k = n % 4, w = (n % 7 - 3) * .006, [from, to] = k < 2 ? [[0, .2 + w], [1, .8 + w]] : k === 2 ? [[1, .8 + w], [0, .2 + w]] : [[.5 + w, 1], [.5, 0]]
      r.setHeader('Content-Encoding', 'gzip'); const body = gzipSync(JSON.stringify(telemetry({ from, to, me: id.startsWith('minha') ? 'account.eu' : null }))); return setTimeout(() => r.end(body), pubg.mode === 'lento' ? 1500 : 5)
    }
    r.statusCode = 404; r.end()
  }); await new Promise(ok => game.listen(0, '127.0.0.1', ok))
}
async function open() {
  const env = { ...process.env, ATLAS_USER_DATA: data, ATLAS_PUBG_API: game ? `http://127.0.0.1:${game.address().port}` : 'http://127.0.0.1:9', ATLAS_UPDATE_API: hub ? `http://127.0.0.1:${hub.address().port}/latest` : 'http://127.0.0.1:9/', ...(at && { ATLAS_CHECK_SITE: at + '/lista', ATLAS_CHECK_STEAM: at + '/steam' }) }; delete env.ELECTRON_RUN_AS_NODE
  const app = await _electron.launch({ executablePath: exe ?? electronPath, args: exe ? [] : ['.'], env })
  const page = await app.firstWindow()
  page.setDefaultTimeout(8000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  return { app, page }
}
const shot = (p, n) => p.screenshot({ path: join(shots, n + '.png') })
let group = 1
const step = async (name, fn) => { if (group !== part) return; const t = Date.now(); await fn(); console.log(`ok  ${name} (${Date.now() - t} ms)`) }
const nav = async (page, area) => { await page.locator('.lado').getByRole('button', { name: area }).first().click(); await page.waitForTimeout(420) }

const drag = (label, v) => page.getByLabel(label).fill(String(v))
let { app, page } = await open()
try {
  await step('abertura toca e revela a interface', async () => {
    await page.waitForSelector('.boot')
    const leaving = page.waitForSelector('.boot.saindo') // a espera começa já: com a máquina ocupada, as capturas passam do fim da animação
    for (const [n, t] of [['boot-1', 900], ['boot-2', 1200], ['boot-3', 700]]) { await page.waitForTimeout(t); await shot(page, n) }
    await leaving; await page.waitForTimeout(230); await shot(page, 'boot-4')
    await page.waitForSelector('.boot', { state: 'detached' })
    await shot(page, 'painel')
  })
  await step('todas as áreas abrem', async () => {
    const n = await page.locator('.lado li').count(); assert.equal(n, 19)
    for (let i = 0; i < n; i++) {
      await page.locator('.lado li button').nth(i).click(); await page.waitForTimeout(380)
      assert.equal(await page.locator('.fatal').count(), 0); assert.ok(await page.locator('main h1').count())
      const over = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth })
      assert.ok(over <= 0, `área ${i} rola para o lado: ${over}px`)
      await shot(page, `area-${String(i + 1).padStart(2, '0')}`)
    }
  })
  await step('todos os itens da base abrem', async () => {
    const bad = await page.evaluate(async () => {
      const bad = []
      document.documentElement.dataset.motion = 'off'
      for (const t of ['weapon', 'vehicle', 'map', 'lesson', 'update', 'spots', 'attachment', 'throwable', 'guide', 'drill']) for (const e of await window.atlas.entries(t)) {
        location.hash = `#/${e.area}/${e.id}`; await new Promise(r => setTimeout(r, 25))
        if (document.querySelector('main h1')?.textContent !== e.title) bad.push(e.id)
      }
      document.documentElement.dataset.motion = 'on'
      return bad
    })
    assert.deepEqual(bad, [])
  })
  await step('ordenar e filtrar armas', async () => {
    await nav(page, 'Armas')
    await page.getByRole('button', { name: 'SR', exact: true }).click()
    await page.getByRole('button', { name: 'Alcance' }).click()
    assert.equal(await page.locator('tbody .nome').first().textContent(), 'Lynx AMR')
    await page.getByRole('button', { name: 'Alcance' }).click()
    assert.notEqual(await page.locator('tbody .nome').first().textContent(), 'Lynx AMR')
  })
  await step('acessórios: comparar, filtrar por arma e abrir', async () => {
    await nav(page, 'Acessórios'); await shot(page, 'acessorios')
    assert.match(await page.locator('tbody tr', { hasText: 'Half Grip' }).textContent(), /\+8%.*\+16%/)
    await page.getByLabel('Só o que entra em').selectOption({ label: 'AKM' }); await page.getByText('AKM não tem encaixe de empunhadura.').waitFor()
    await page.getByRole('button', { name: 'Boca do cano' }).click(); assert.equal(await page.locator('tbody tr').count(), 4)
    await page.locator('tbody .nome', { hasText: 'Muzzle Brake' }).click(); await page.waitForTimeout(450)
    assert.equal(await page.locator('.efeitos b').first().textContent(), '+10%'); await shot(page, 'acessorio')
    await page.locator('.entra').getByRole('button', { name: 'M416' }).click(); await page.waitForTimeout(450)
    assert.equal(await page.locator('.encaixes .chip').count(), 22); await shot(page, 'arma-encaixes')
  })
  await step('granadas: a régua responde à distância', async () => {
    await nav(page, 'Granadas'); const line = n => page.locator('.explosao-linha', { hasText: n }).locator('output').textContent()
    await drag(/Sua distância/, 3); assert.equal(await line('Frag'), '157 de dano'); assert.equal(await line('Sticky'), '77 de dano'); assert.equal(await line('Stun'), 'pode cegar')
    await drag(/Sua distância/, 12); assert.equal(await line('Frag'), 'fora do alcance'); await shot(page, 'granadas')
    await page.locator('tbody .nome', { hasText: 'Frag Grenade' }).click(); await page.waitForTimeout(450); await shot(page, 'granada')
  })
  await step('zona: linha do tempo por modo', async () => {
    await nav(page, 'Fundamentos'); await shot(page, 'fundamentos'); await page.getByRole('button', { name: /^Zona azul/ }).click(); await page.waitForTimeout(450)
    await drag('Minuto da partida', 330); await page.getByText('Fase 1, zona fechando. Para em 4:30.').waitFor()
    await page.getByRole('button', { name: 'Ranqueada e esports' }).click(); await page.getByText('Fase 1, zona fechando. Para em 3:00.').waitFor(); await drag('Minuto da partida', 700); await shot(page, 'zona')
    for (const x of ['guia/cura-e-energia', 'guia/som', 'aula/granadas']) { await page.evaluate(h => { location.hash = '#/x/' + h }, x); await page.waitForTimeout(450); await shot(page, x.replace('/', '-')) }
  })
  await step('mochila: sugestão, ajuste, extras e memória', async () => {
    await nav(page, 'Mochila'); const qty = n => page.getByLabel('Quantidade de ' + n, { exact: true }).textContent(), total = () => page.locator('.kit-total').textContent(), k = page.locator('.kit')
    await page.getByLabel('Arma principal').selectOption('arma/m416'); await page.getByLabel('Segunda arma').selectOption('arma/kar98k'); await k.getByRole('button', { name: 'Nível 3' }).click(); await page.waitForTimeout(450)
    assert.equal(await qty('5.56mm'), '150'); assert.equal(await qty('7.62mm'), '50'); assert.equal(await qty('Smoke Grenade'), '3'); assert.match(await total(), /de 370$/); await shot(page, 'mochila')
    const before = await total(); await page.getByRole('button', { name: 'Mais Frag Grenade' }).click(); assert.equal(await qty('Frag Grenade'), '3'); assert.notEqual(await total(), before)
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Mais Frag Grenade' }).click(); await page.getByText(/Passou .* do espaço/).waitFor(); await shot(page, 'mochila-cheia')
    await page.getByRole('button', { name: 'Voltar à sugestão' }).click(); assert.equal(await total(), before)
    await k.getByRole('button', { name: /Emergency Pickup/ }).first().click(); assert.equal(await qty('Emergency Pickup'), '1'); await page.getByRole('button', { name: 'Menos Emergency Pickup' }).click(); assert.equal(await total(), before)
    await k.getByRole('button', { name: 'Nível 1' }).click(); await page.waitForTimeout(400); assert.match(await total(), /de 270$/); await nav(page, 'Estratégias'); await shot(page, 'estrategias'); await nav(page, 'Mochila'); assert.equal(await page.getByLabel('Arma principal').inputValue(), 'arma/m416'); assert.match(await total(), /de 270$/)
  })
  await step('estratégias e combate: desenhos trocam', async () => {
    await page.evaluate(() => { location.hash = '#/estrategias/guia/rotacoes' }); await page.waitForTimeout(1300); await shot(page, 'rotacoes')
    await page.locator('.esquema').getByRole('button', { name: 'Dividida 2 e 2' }).click(); await page.waitForTimeout(900); assert.equal(await page.locator('.esquema .rota').count(), 2); await shot(page, 'rotacoes-2')
    await page.evaluate(() => { location.hash = '#/combate/guia/contra-varios' }); await page.waitForTimeout(1300); await shot(page, 'contra-varios'); await nav(page, 'Combate'); await shot(page, 'combate')
  })
  await step('busca por pergunta e teclado', async () => {
    await page.keyboard.press('Control+k')
    await page.keyboard.type('Onde ficam as salas secretas de Taego?'); await page.waitForSelector('.achados .spots'); await shot(page, 'busca')
    await page.keyboard.press('Control+k'); await page.keyboard.type('beryl m762'); await page.waitForTimeout(350)
    await page.keyboard.press('Enter'); await page.waitForTimeout(450)
    assert.equal(await page.locator('main h1').textContent(), 'Beryl M762'); await shot(page, 'arma')
  })
  group = 2
  if (part > 1) await page.waitForSelector('main h1').then(() => page.waitForSelector('.boot', { state: 'detached' }))
  await step('favorito, anotação e aula', async () => {
    await page.evaluate(() => { location.hash = '#/armas/arma/beryl-m762' }); await page.waitForTimeout(450)
    await page.locator('.cabeca .fav').click()
    await page.locator('#nota').fill('Testar com empunhadura'); await nav(page, 'Mapas') // sai antes do salvamento automático
    await page.locator('.placas button').first().click(); await page.waitForTimeout(450)
    await nav(page, 'Academia'); await page.getByRole('button', { name: /Como funciona uma partida/ }).click(); await page.waitForTimeout(400)
    await page.getByRole('button', { name: 'Perde vida' }).click(); await page.getByRole('button', { name: 'Concluir aula' }).click()
    await page.getByRole('button', { name: 'Aula concluída' }).waitFor(); await shot(page, 'aula')
  })
  await step('todas as miniaturas de mapa carregam', async () => {
    await nav(page, 'Mapas'); await page.waitForFunction(() => { const i = [...document.querySelectorAll('.placa img')]; return i.length === 11 && i.every(x => x.complete && x.naturalWidth === 640) }); await shot(page, 'mapas')
  })
  await step('mapa: imagem, zoom até os prédios, cidade e grade', async () => {
    await page.getByRole('button', { name: /^Erangel/ }).first().click()
    await page.waitForFunction(() => document.querySelector('.leaflet-image-layer')?.naturalWidth === 1024); await page.waitForTimeout(700); await shot(page, 'mapa')
    await page.getByRole('button', { name: 'Pochinki' }).click(); await page.waitForTimeout(1600)
    const near = await page.evaluate(() => { const v = document.querySelector('.visor').getBoundingClientRect(), c = document.querySelector('.visor-mapa path').getBoundingClientRect(); return Math.hypot(v.x + v.width / 2 - c.x - c.width / 2, v.y + v.height / 2 - c.y - c.height / 2) })
    assert.ok(near < 4, `cidade fora do centro: ${near}px`); await shot(page, 'mapa-cidade')
    for (let i = 0; i < 2; i++) { await page.getByTitle('Aproximar').click(); await page.waitForTimeout(500) }
    await page.waitForFunction(() => { const t = [...document.querySelectorAll('.leaflet-tile')].filter(x => x.src.includes('/3/')); return t.length && t.every(x => x.complete && x.naturalWidth === 1024) }); await page.waitForTimeout(400); await shot(page, 'mapa-perto')
    const z = await page.evaluate(() => ['.leaflet-base-pane', '.leaflet-tile-pane'].map(s => +getComputedStyle(document.querySelector(s)).zIndex)); assert.ok(z[0] < z[1], 'a imagem de base cobre os detalhes')
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.visor-mapa')).backgroundColor), 'rgba(0, 0, 0, 0)')
    const b = await page.locator('.visor').boundingBox(), tf = () => page.locator('.leaflet-map-pane').getAttribute('style'), before = await tf()
    await page.mouse.move(b.x + 400, b.y + 200); await page.mouse.down(); await page.mouse.move(b.x + 250, b.y + 120, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(400)
    assert.notEqual(await tf(), before); assert.match(await page.locator('.visor-pos').textContent(), /km leste/)
    await page.getByTitle('Ver o mapa inteiro').click(); await page.waitForTimeout(600); await page.getByTitle('Grade de 1 km').click()
    assert.equal(await page.locator('.visor-mapa path').count(), 16); await shot(page, 'mapa-grade')
    assert.equal(await app.evaluate(({ net }) => Promise.all(['atlas://mapas/..%2f..%2fpackage.json', 'atlas://mapas/erangel/9/0_0.webp', 'atlas://mapas/erangel/0/0_0.webp'].map(u => net.fetch(u).then(r => r.status)))).then(String), '404,404,200')
    await nav(page, 'Academia'); await page.getByRole('button', { name: /Como funciona uma partida/ }).click(); await page.waitForTimeout(400)
  })
  await step('drops: planejar salto, trocar camada e mapa', async () => {
    await nav(page, 'Drops'); await page.waitForFunction(() => document.querySelector('.leaflet-image-layer')?.naturalWidth === 1024); await page.waitForTimeout(400)
    const box = await page.locator('.visor').boundingBox(), side = Math.min(box.width, box.height), at = (x, y) => page.mouse.click(box.x + box.width / 2 + (x - .5) * side, box.y + box.height / 2 + (y - .5) * side)
    await at(.35, .62); await at(.1, .6); await at(.9, .4); await page.waitForTimeout(300)
    assert.match(await page.locator('.veredito.ideal').textContent(), /a 725 m do seu ponto/); assert.equal(await page.locator('.m-sair').count(), 1); await shot(page, 'drops')
    await page.locator('.locais li button', { hasText: 'Primorsk' }).click(); await page.locator('.veredito.longe').waitFor()
    await page.getByRole('button', { name: 'Salas secretas' }).click(); assert.equal(await page.locator('.m-salas').count(), 14)
    await page.evaluate(() => document.querySelector('main').scrollTo(0, 600)); await page.waitForTimeout(300); await shot(page, 'drops-baixo')
    await page.getByLabel('Mapa', { exact: true }).selectOption('taego'); await page.waitForTimeout(500)
    await page.getByLabel('Quero cair em').selectOption({ index: 1 }); assert.ok(await page.locator('.rotas-boas li').count() > 0); await page.locator('.rotas-boas li button').first().click(); await page.waitForTimeout(500); assert.equal(await page.locator('.veredito').count(), 1); assert.equal(await page.locator('.m-sair').count(), 1); assert.notEqual(await page.getByLabel('O avião vai').inputValue(), '')
    await shot(page, 'drops-rota-pronta'); await page.getByLabel('Passando').selectOption('direita'); await page.getByLabel('O avião vai').selectOption('2'); await page.getByText('Onde esta rota deixa você rápido').waitFor(); await page.locator('.rotas-boas .chip').first().click(); await page.locator('.veredito:not(.longe)').waitFor(); await page.evaluate(() => document.querySelector('main').scrollTo(0, 620)); await page.waitForTimeout(600); await shot(page, 'drops-rota-lista'); await page.getByRole('button', { name: 'Limpar' }).click(); assert.equal(await page.getByLabel('O avião vai').inputValue(), '')
    assert.equal(await page.locator('.m-salas').count(), 15); assert.equal(await page.locator('.veredito').count(), 0); await shot(page, 'drops-taego')
    await page.evaluate(() => { location.hash = '#/drops/salas/miramar' }); await page.waitForTimeout(700); await shot(page, 'salas')
    await page.evaluate(() => { location.hash = '#/academia/aula/cair-mais-rapido' }); await page.waitForTimeout(500); await shot(page, 'aula-queda')
    await nav(page, 'Academia'); await page.getByRole('button', { name: /Como funciona uma partida/ }).click(); await page.waitForTimeout(400)
  })
  await step('atlas: camadas, marcar, arrastar, apagar, rota e medir', async () => {
    const user = () => page.evaluate(() => window.atlas.user()), ready = () => page.waitForFunction(() => document.querySelector('.leaflet-image-layer')?.naturalWidth === 1024)
    await page.evaluate(() => { location.hash = '#/mapas/mapa/rondo' }); await ready(); await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Carros', exact: true }).click(); assert.equal(await page.locator('.m-carros').count(), 34); assert.equal(await page.locator('.visor-mapa path').count(), 214)
    assert.equal(await page.locator('.locais.k-carros li').count(), 34); await page.getByRole('button', { name: 'Planadores', exact: true }).click(); assert.equal(await page.locator('.m-planadores.possivel').count(), 20); await shot(page, 'atlas-rondo')
    await page.evaluate(() => { location.hash = '#/mapas/mapa/erangel' }); await page.waitForTimeout(500); await ready(); await page.waitForTimeout(500)
    for (const l of ['Carros', 'Planadores', 'Postos', 'Barcos']) await page.getByRole('button', { name: l, exact: true }).click()
    await page.waitForTimeout(200); await shot(page, 'atlas-camadas'); for (const l of ['Carros', 'Planadores', 'Postos', 'Barcos']) await page.getByRole('button', { name: l, exact: true }).click()
    await page.evaluate(() => document.querySelector('main').scrollTo(0, 0)); await page.waitForTimeout(200)
    const box = await page.locator('.visor').boundingBox(), side = Math.min(box.width, box.height), xy = (x, y) => [box.x + box.width / 2 + (x - .5) * side, box.y + box.height / 2 + (y - .5) * side], at = (x, y) => page.mouse.click(...xy(x, y))
    await page.getByRole('button', { name: 'Marcar ponto' }).click(); await page.locator('.cartao').getByRole('button', { name: 'Loot' }).click(); await at(.5, .3)
    await page.getByLabel('Nome', { exact: true }).fill('Casa <b>azul'); await at(.6, .45); await page.locator('.cartao').getByRole('button', { name: 'Perigo' }).click(); await page.waitForTimeout(150)
    let u = await user(); assert.equal(u.marks.length, 2); assert.deepEqual(u.marks.map(m => m.kind), ['loot', 'perigo']); assert.equal(u.marks[0].name, 'Casa <b>azul'); assert.ok(Math.abs(u.marks[0].x - .5) < .01 && Math.abs(u.marks[0].y - .3) < .01)
    assert.equal(await page.locator('.minha-marca b b').count(), 0); await shot(page, 'atlas-marca')
    const [mx, my] = xy(.6, .45); await page.mouse.move(mx, my - 18); await page.mouse.down(); await page.mouse.move(mx + 60, my - 18, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(250)
    u = await user(); assert.ok(u.marks[1].x > .6 + 40 / side, 'arrastar não moveu'); assert.equal(u.marks.length, 2)
    await page.locator('.cartao').getByRole('button', { name: 'Apagar' }).click(); await page.waitForTimeout(150); assert.equal((await user()).marks.length, 1)
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click(); await page.waitForTimeout(150); assert.equal((await user()).marks.length, 2)
    await page.getByRole('button', { name: 'Traçar rota' }).click(); for (const p of [[.3, .5], [.4, .6], [.5, .62], [.55, .7]]) await at(...p)
    await page.getByRole('button', { name: 'Desfazer ponto' }).click(); await page.locator('.cartao').getByRole('button', { name: 'De carro' }).click(); await page.getByLabel('Nome da rota').fill('Para o centro'); await page.waitForTimeout(150)
    u = await user(); assert.equal(u.routes.length, 1); assert.equal(u.routes[0].points.length, 3); assert.equal(u.routes[0].kind, 'carro'); assert.equal(u.routes[0].name, 'Para o centro'); await shot(page, 'atlas-rota'); await page.getByRole('button', { name: 'Pronto' }).click()
    await page.getByRole('button', { name: 'Medir', exact: true }).click(); await at(.5, .5); await at(.55, .5); await page.waitForTimeout(150)
    assert.match(await page.locator('.medida').textContent(), /^4[01]\d m rumo 90°, leste/); await page.getByLabel('Altura do alvo').fill('50'); { // fórmula publicada pela comunidade, escrita de outro jeito que a do aplicativo; tolera o arredondamento da distância na tela
      const L = parseInt(await page.locator('.medida b').textContent()), b = 50 / L, want = (L + b * (700 - Math.sqrt(490000 - 1400 * L * b - L * L))) / (b * b + 1), got = parseInt((await page.locator('.cartao .veredito b').textContent()))
      assert.ok(Math.abs(got - want) <= 1.5, `morteiro ${got}, esperado ${want}`) }; await shot(page, 'atlas-medir')
    await at(.7, .5); await page.getByText(/Longe demais/).waitFor(); await page.keyboard.press('Escape'); assert.equal(await page.locator('.cartao').count(), 0)
    await page.locator('.minhas li button', { hasText: 'Para o centro' }).click(); await page.getByRole('button', { name: 'Continuar rota' }).waitFor(); await page.getByRole('button', { name: 'Pronto' }).click()
    await page.evaluate(() => { location.hash = '#/drops' }); await page.waitForTimeout(700); assert.equal(await page.locator('.minha-marca').count(), 2)
    { const b = await page.locator('.visor').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * .3); await page.getByRole('button', { name: 'Guardar destino no mapa' }).click(); await page.waitForTimeout(150)
      const u = await user(), m = u.marks.find(m => m.kind === 'pouso'); assert.ok(m && m.map === 'erangel'); assert.equal(await page.locator('.minha-marca').count(), 3); await page.evaluate(id => window.atlas.deleteMark(id), m.id) }
    await page.evaluate(() => { location.hash = '#/mapas/mapa/taego' }); await page.waitForTimeout(500); await ready(); await page.getByRole('button', { name: 'Marcar ponto' }).click(); await page.locator('.visor-mapa').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    { const m = (await user()).marks.find(m => m.map === 'taego'); assert.ok(Math.abs(m.x - .5) < .01 && Math.abs(m.y - .5) < .01); await page.locator('.cartao').getByRole('button', { name: 'Apagar' }).click(); await page.waitForTimeout(150); assert.equal((await user()).marks.length, 2) }
    await page.evaluate(() => { location.hash = '#/fundamentos/guia/morteiro' }); await page.waitForTimeout(500); await drag('Distância no mapa', 500); await drag('Altura do alvo', 30); await page.getByText('coloque 513 m').waitFor(); await shot(page, 'morteiro')
    await nav(page, 'Academia'); await page.getByRole('button', { name: /Como funciona uma partida/ }).click(); await page.waitForTimeout(400)
  })
  await step('voltar preserva o caminho', async () => {
    await page.keyboard.press('Alt+ArrowLeft'); await page.waitForTimeout(400)
    assert.equal(await page.locator('main h1').textContent(), 'Academia')
  })
  await step('exportar, importar e pacote inválido', async () => {
    await nav(page, 'Configurações')
    const out = join(data, 'export.json'), bad = join(data, 'ruim.json'); writeFileSync(bad, '{"id":"x","version":1,"entries":[{"id":"arma/x","type":"weapon","area":"armas","title":"X","body":[],"keywords":[],"data":{}}]}')
    await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }); dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }) }, out)
    await page.getByRole('button', { name: 'Exportar' }).click(); await page.getByText('Dados exportados.').waitFor()
    await page.getByRole('button', { name: 'Importar' }).click(); await page.getByText('Dados importados.').waitFor()
    await app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }) }, bad)
    await page.getByRole('button', { name: 'Instalar pacote' }).click(); await page.getByText(/Pacote recusado/).waitFor()
    await page.getByLabel('Animação de abertura').selectOption('desligada'); await page.waitForTimeout(200)
  })
  await step('janela pequena não quebra', async () => {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 640)); await page.waitForTimeout(300)
    for (const a of ['Painel', 'Armas', 'Acessórios', 'Granadas', 'Mochila', 'Fundamentos', 'Veículos', 'Academia', 'Mapas']) { await nav(page, a); await shot(page, 'pequena-' + a)
      const over = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth }); assert.ok(over <= 0, `${a}: sobra ${over}px`) }
    await page.locator('.placas button').first().click(); await page.waitForTimeout(700); await page.getByRole('button', { name: 'Marcar ponto' }).click(); await shot(page, 'pequena-mapa')
    const over = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth }); assert.ok(over <= 0, `mapa: sobra ${over}px`)
    await page.evaluate(() => { location.hash = '#/drops' }); await page.waitForTimeout(700); await page.getByLabel('Quero cair em').selectOption('Pochinki'); await page.getByLabel('O avião vai').selectOption('2'); await page.waitForTimeout(400); await page.locator('.veredito').waitFor(); assert.ok(await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth <= m.clientWidth })); await shot(page, 'pequena-drops')
  })
  await step('dados continuam depois de fechar e abrir', async () => {
    await app.close(); const t = Date.now(); ({ app, page } = await open()); await page.waitForSelector('main h1'); console.log(`    reabertura até o painel: ${Date.now() - t} ms`)
    assert.equal(await page.locator('.boot').count(), 0)
    await nav(page, 'Favoritos'); await shot(page, 'favoritos')
    await page.getByText('Testar com empunhadura').waitFor(); assert.ok(await page.locator('.linhas b', { hasText: 'Beryl' }).count())
    const u = await page.evaluate(() => window.atlas.user()); assert.equal(u.progress.length, 1); assert.equal(u.marks.length, 2); assert.equal(u.routes.length, 1)
  })
  await step('busca responde rápido', async () => {
    const ms = await page.evaluate(async () => { const t = performance.now(); for (let i = 0; i < 50; i++) await window.atlas.search('Qual arma tem melhor desempenho a longa distância?'); return (performance.now() - t) / 50 })
    console.log(`    média por busca: ${ms.toFixed(1)} ms`); assert.ok(ms < 60)
  })
  group = 3
  await step('plano: criar, treinar, medir e pular', async () => {
    await nav(page, 'Academia'); const tab = n => page.locator('.filtro').first().getByRole('button', { name: n, exact: true }).click().then(() => page.waitForTimeout(450)), user = () => page.evaluate(() => window.atlas.user())
    await tab('Progresso'); await page.getByText('O seu histórico aparece aqui').waitFor(); await tab('Meu plano')
    assert.ok(await page.getByRole('button', { name: 'Criar plano' }).isDisabled())
    for (const n of ['Recoil', 'Leitura de zona', 'Mira']) await page.locator('.dificuldades button', { hasText: n }).click()
    assert.ok(await page.locator('.dificuldades button', { hasText: 'Movimentação' }).isDisabled()); await shot(page, 'plano-montar')
    await page.getByRole('button', { name: 'Criar plano' }).click(); await page.locator('.sessao').waitFor(); await shot(page, 'plano')
    const p = (await user()).plans[0]; assert.equal(p.sessions.length, 12); assert.deepEqual(p.skills, ['recoil', 'zona', 'mira'])
    await page.locator('.sessao li button', { hasText: 'Carregador a 100 m' }).click(); await page.waitForTimeout(450)
    await page.getByRole('button', { name: 'Começar o tempo' }).click(); await page.waitForTimeout(1300); assert.match(await page.getByLabel('Tempo restante').textContent(), /^5:5/); await page.getByRole('button', { name: 'Pausar' }).click()
    const box = page.locator('.placar input'), save = page.getByRole('button', { name: 'Anotar', exact: true })
    await box.fill('9'); await page.getByText('O máximo deste exercício é 5.').waitFor(); assert.ok(await save.isDisabled()); await box.fill('3'); await page.getByLabel('Observação').fill('M416 completa'); await save.click()
    for (const v of ['2', '4', '4']) { await page.waitForTimeout(120); await box.fill(v); await save.click() }
    await page.getByText('Você passou pelas três metas').waitFor(); await page.waitForTimeout(200); await shot(page, 'exercicio'); let r = (await user()).results; assert.equal(r.length, 4); assert.equal(r.filter(x => x.plan).length, 1)
    await page.locator('.resultados li button').first().click(); await page.waitForTimeout(150); assert.equal((await user()).results.length, 3); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(150); assert.equal((await user()).results.length, 4)
    await page.getByRole('button', { name: 'Voltar ao plano' }).click(); await page.waitForTimeout(450); assert.equal(await page.locator('.sessao li i.feito').count(), 1)
    await page.getByRole('button', { name: 'Pular esta sessão' }).click(); await page.getByRole('heading', { name: /^Sessão 2/ }).waitFor()
    await tab('Exercícios'); await page.locator('.exercicios').getByRole('button', { name: 'Recoil', exact: true }).click(); assert.equal(await page.locator('.exercicios li').count(), 4); await shot(page, 'exercicios')
    await tab('Progresso'); await page.locator('.boletim .v-subiu, .boletim td').first().waitFor(); await shot(page, 'progresso')
  })
  await step('prova de decisão corrige e guarda a nota', async () => {
    await page.evaluate(() => { location.hash = '#/academia/treino/prova-de-decisao' }); await page.waitForTimeout(450); await shot(page, 'prova')
    await page.getByRole('button', { name: 'Leitura de zona', exact: true }).click(); await page.getByRole('button', { name: 'Começar a prova' }).click()
    for (let i = 0; i < 10; i++) { await page.locator('.respostas button').first().click(); if (!i) await shot(page, 'prova-pergunta'); await page.getByRole('button', { name: i < 9 ? 'Próxima' : 'Ver resultado', exact: true }).click() }
    const title = await page.locator('.prova-fim h2').textContent(), last = await page.evaluate(async () => (await window.atlas.user()).results.at(-1)); assert.equal(title, `${last.value} de 10`); assert.equal(await page.locator('.prova-fim li').count(), 10 - last.value); await shot(page, 'prova-fim')
  })
  await step('plano concluído mostra o relatório e abre o próximo', async () => {
    await page.evaluate(async () => { const u = await window.atlas.user(), p = u.plans.at(-1); let k = 0; for (const [n, s] of p.sessions.entries()) for (const i of s.items) if (i.startsWith('aula/')) await window.atlas.setProgress(i, true); else await window.atlas.saveResult({ id: `e2e-${n}-${k++}`, drill: i, value: s.kind === 'avaliar' ? (i.includes('zona') || i.includes('hora') ? 3 : 5) : 4, note: '', at: new Date(Date.now() + k * 1000).toISOString(), plan: p.id, session: n }); await window.atlas.saveSettings({ intro: 'desligada' }) })
    await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.evaluate(() => { location.hash = '#/academia/plano' })
    await page.getByRole('heading', { name: 'Plano concluído' }).waitFor(); assert.ok(await page.locator('.boletim .v-subiu').count()); assert.ok(await page.locator('.boletim .v-caiu').count()); await page.waitForTimeout(600); await shot(page, 'plano-fim')
    await page.getByRole('button', { name: 'Montar o próximo plano' }).click(); await page.getByText('Planos anteriores').first().waitFor(); assert.ok(await page.locator('.dificuldades [aria-pressed=true]').count()); await nav(page, 'Painel'); await shot(page, 'painel-plano')
  })
  await step('janela pequena não quebra o treino', async () => {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 640)); await page.waitForTimeout(300)
    for (const h of ['academia/plano', 'academia/exercicios', 'academia/progresso', 'academia/treino/carregador-100', 'academia/treino/prova-de-decisao']) { await page.evaluate(h => { location.hash = '#/' + h }, h); await page.waitForTimeout(500); await shot(page, 'pequena-' + h.split('/').at(-1))
      const over = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth }); assert.ok(over <= 0, `${h}: sobra ${over}px`) }
  })
  group = 4
  const matches = () => page.evaluate(async () => (await window.atlas.user()).matches), open6 = async h => { await page.evaluate(h => { location.hash = '#/' + h }, h); await page.waitForTimeout(500) }
  await step('competitivo: funções, temporada e calculadora', async () => {
    await nav(page, 'Competitivo'); assert.equal(await page.locator('.temas li').count(), 16); await page.getByText('A seguir:').or(page.getByText('Previsto para agora:')).or(page.getByText('terminou')).first().waitFor(); await shot(page, 'comp-estudar')
    await open6('competitivo/guia/funcoes'); await page.getByRole('tab', { name: /Âncora/ }).click(); await page.getByRole('heading', { name: 'Âncora' }).waitFor(); await shot(page, 'comp-funcoes')
    await open6('competitivo/guia/pontuacao'); await page.getByText('no desempate').waitFor(); assert.match(await page.locator('.pontuar .veredito').textContent(), /O rival está na frente no desempate: tem mais pontos de colocação/)
    await page.getByLabel('Abates, sua equipe, partida 1').fill('11'); assert.match(await page.locator('.pontuar .veredito').textContent(), /Sua equipe está na frente no total/)
    await page.getByRole('button', { name: 'Partida', exact: true }).click(); await page.getByLabel('Lugar, rival, partida 2').selectOption('1'); assert.match(await page.locator('.somar tfoot').textContent(), /25/); await shot(page, 'comp-pontos')
    for (const g of ['temporada-2027', 'rotacao-de-equipe', 'regulamento', 'equipes-2026']) { await open6('competitivo/guia/' + g); await shot(page, 'comp-' + g) }
  })
  await step('diário: registrar, marcar no mapa, corrigir e apagar', async () => {
    await open6('competitivo/diario'); await page.getByRole('button', { name: 'Registrar partida' }).click(); await page.locator('.partida').waitFor(); await page.waitForTimeout(900)
    await page.getByLabel('Nome', { exact: true }).fill('Treino de rotação'); await page.getByLabel('Lugar', { exact: true }).fill('4'); await page.getByLabel('Abates', { exact: true }).fill('6'); await page.getByText('10 pontos na tabela oficial').waitFor()
    const map = page.locator('.visor-mapa'), box = async () => { await map.scrollIntoViewIfNeeded(); return map.boundingBox() }
    let b = await box(); await page.mouse.click(b.x + b.width / 2 - 60, b.y + b.height / 2 - 40); await page.locator('.momento').waitFor()
    await page.getByLabel('Tempo de partida').fill('5:00'); await page.getByLabel('Como você avalia').getByRole('button', { name: 'Erro' }).click(); await page.getByLabel('O que aconteceu e por quê').fill('Saímos tarde demais.')
    await page.getByText('Fase 1, zona fechando').waitFor(); await page.getByRole('button', { name: 'Pronto', exact: true }).click()
    b = await box(); await page.mouse.click(b.x + b.width / 2 + 70, b.y + b.height / 2 + 50); await page.locator('.momento').waitFor(); await page.getByLabel('Tempo de partida').fill('9:99'); await page.getByRole('alert').waitFor(); await page.getByLabel('Tempo de partida').fill('2:10'); await page.waitForTimeout(250)
    let m = (await matches())[0]; assert.deepEqual(m.moments.map(k => k.t), [130, 300]); assert.equal(m.moments[1].text, 'Saímos tarde demais.'); assert.ok(m.moments.every(k => k.x > 0 && k.y > 0)); assert.equal(await page.locator('.marca-mapa').count(), 2); await shot(page, 'diario-partida')
    b = await box(); await page.mouse.click(b.x + b.width / 2 + 100, b.y + b.height / 2 - 90); await page.waitForTimeout(250); assert.notEqual((await matches())[0].moments[0].x, m.moments[0].x); assert.equal((await matches())[0].moments.length, 2)
    await page.getByRole('button', { name: 'Apagar momento' }).click(); await page.waitForTimeout(150); assert.equal((await matches())[0].moments.length, 1); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(150); assert.equal((await matches())[0].moments.length, 2)
    await page.locator('.partida-dados select').first().selectOption('sanhok'); await page.getByText('não tem os tempos da zona').waitFor(); assert.ok((await matches())[0].moments.every(k => k.x === null)); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(700); m = (await matches())[0]; assert.equal(m.map, 'erangel'); assert.ok(m.moments.every(k => k.x !== null))
    await page.getByLabel('O que levar para a próxima').fill('Sair na fase 1 parada.'); await page.waitForTimeout(150)
    await page.getByRole('button', { name: 'Apagar', exact: true }).click(); await page.waitForTimeout(500); assert.equal((await matches()).length, 0); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(200); assert.equal((await matches()).length, 1)
  })
  await step('diário: resumo, filtro e volta depois de fechar', async () => {
    await page.evaluate(async () => { const kinds = ['pouso', 'rotacao', 'briga', 'fim'], v = ['ruim', 'boa', 'duvida']; for (let i = 0; i < 6; i++) await window.atlas.saveMatch({ id: 'e2e-part-' + i, at: new Date().toISOString(), date: `2026-12-${20 + i}`, title: '', map: ['erangel', 'miramar', 'taego'][i % 3], mode: 'ranqueada', kind: i % 2 ? 'scrim' : 'minha', team: '', place: 3 + i * 2, kills: i, lesson: '', moments: kinds.map((k, n) => ({ id: `mm-${i}-${n}`, t: 90 + n * 380 + i * 20, kind: k, verdict: v[(n + i) % 3], text: '', x: null, y: null })) }); await window.atlas.saveSettings({ intro: 'desligada' }) })
    await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await open6('competitivo/diario')
    assert.equal(await page.locator('.partidas li').count(), 7); await page.getByText('Onde mais se erra').waitFor(); await shot(page, 'diario'); await page.getByRole('button', { name: 'Scrim', exact: true }).click(); assert.equal(await page.locator('.partidas li').count(), 3)
    await page.getByRole('button', { name: 'Todas', exact: true }).click(); await page.locator('.partidas li button', { hasText: 'Treino de rotação' }).click(); await page.locator('.partida').waitFor(); assert.equal(await page.getByLabel('O que levar para a próxima').inputValue(), 'Sair na fase 1 parada.')
  })
  await step('janela pequena não quebra o competitivo', async () => {
    const id = (await matches()).find(m => m.title).id; await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 640)); await page.waitForTimeout(300)
    for (const [n, h] of [['estudar', 'competitivo'], ['funcoes', 'competitivo/guia/funcoes'], ['pontuacao', 'competitivo/guia/pontuacao'], ['temporada', 'competitivo/guia/temporada-2027'], ['equipes', 'competitivo/guia/equipes-2026'], ['diario', 'competitivo/diario'], ['partida', 'competitivo/diario/' + id]]) { await open6(h); await shot(page, 'pequena-comp-' + n)
      const over = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth }); assert.ok(over <= 0, `${h}: sobra ${over}px`) }
  })
  group = 5
  const user = () => page.evaluate(() => window.atlas.user()), open7 = async h => { await page.evaluate(h => { location.hash = '#/' + h }, h); await page.waitForTimeout(500) }
  await step('ferramentas: tudo na lista abre de verdade', async () => {
    await nav(page, 'Ferramentas'); const n = await page.locator('.temas li').count(); assert.equal(n, 13); await shot(page, 'ferr-lista'); await page.evaluate(() => { document.documentElement.dataset.motion = 'off' })
    for (let i = 0; i < n; i++) { await page.locator('.temas li > button:first-child').nth(i).click(); await page.waitForTimeout(150); assert.equal(await page.locator('.fatal').count(), 0); assert.notEqual(await page.evaluate(() => location.hash), '#/ferramentas'); await page.evaluate(() => { location.hash = '#/ferramentas' }); await page.locator('.temas li').nth(12).waitFor() }
  })
  await step('comparador: troca, distância, corpo e gráfico', async () => {
    await open7('ferramentas/guia/comparador'); const say = () => page.locator('.comparar .veredito').textContent(); assert.match(await say(), /derruba primeiro|empatam/); await shot(page, 'ferr-comparador')
    const first = await say(); await page.getByLabel('Distância do alvo').fill('300'); assert.match(await say(), /A 300 m/); assert.notEqual(await say(), first)
    await page.getByRole('button', { name: 'Arma', exact: true }).click(); await page.getByLabel('Arma 3').selectOption('arma/s12k'); await page.locator('.lado-a-lado').getByText('não derruba').first().waitFor()
    await page.locator('.condicoes select').selectOption('cabeca'); await page.getByRole('group', { name: 'Capacete do alvo' }).getByRole('button', { name: 'Nível 3' }).click(); await page.getByLabel('Arma 3').selectOption('arma/kar98k')
    const g = page.locator('.grafico'); await g.scrollIntoViewIfNeeded(); const b = await g.boundingBox(); await page.mouse.move(b.x + b.width * .3, b.y + 120); await page.locator('.dica').waitFor(); await shot(page, 'ferr-grafico'); await page.mouse.click(b.x + b.width * .3, b.y + 120); assert.doesNotMatch(await say(), /A 300 m/)
    await page.getByRole('button', { name: 'Dano por tiro' }).click(); await page.waitForTimeout(150); await shot(page, 'ferr-dano'); await page.getByTitle('Tirar AKM').click(); assert.equal(await page.locator('.arma-lado').count(), 2)
    await page.locator('.ranking button:not([disabled])').first().click(); assert.equal(await page.locator('.arma-lado').count(), 3); await page.locator('.ranking').scrollIntoViewIfNeeded(); await shot(page, 'ferr-ranking')
    await open7('armas/arma/groza'); await page.getByText('Tiros para derrubar').waitFor(); await page.getByRole('button', { name: 'Comparar com outra arma' }).scrollIntoViewIfNeeded(); await shot(page, 'ferr-ficha'); await page.getByRole('button', { name: 'Comparar com outra arma' }).click(); await page.waitForTimeout(400); assert.equal(await page.getByLabel('Arma 1').inputValue(), 'arma/groza')
  })
  await step('recuo: ordena, escolhe e leva ao treino', async () => {
    await open7('ferramentas/guia/recuo-por-arma'); const top = () => page.locator('.barras tbody th').first().textContent(), a = await top(); await page.getByRole('button', { name: 'Desvio lateral' }).click(); assert.notEqual(await top(), a)
    await page.locator('.barras tbody').getByText('Beryl M762').click(); await page.locator('.recuo-lado h2', { hasText: 'Beryl' }).waitFor(); assert.ok(await page.locator('.ajuda li').count() > 2); await shot(page, 'ferr-recuo'); await page.getByRole('button', { name: 'Treinar esta arma' }).click(); await page.waitForTimeout(400); assert.match(await page.evaluate(() => location.hash), /carregador-762/)
  })
  await step('loadout: monta, copia, compara e leva para a mochila', async () => {
    await open7('ferramentas/guia/loadout'); const sel = page.locator('.arma-montada > .campo select'); await sel.nth(0).selectOption('arma/m416'); await sel.nth(1).selectOption('arma/vector'); await page.getByText('Duas automáticas cobrem').waitFor()
    await page.getByLabel('Boca do cano, arma principal').selectOption('acessorio/muzzle-brake'); await page.getByLabel('Empunhadura, arma principal').selectOption('acessorio/vertical-foregrip'); await page.locator('.efeitos').getByText('+10% (Muzzle Brake), +15% (Vertical Foregrip)').waitFor(); await page.getByLabel('Nome', { exact: true }).fill('Casa'); await page.waitForTimeout(200)
    assert.equal((await user()).loadouts[0].guns[0].parts.grip, 'acessorio/vertical-foregrip'); await page.getByRole('button', { name: 'Copiar' }).click(); await sel.nth(1).selectOption('arma/sks'); await page.getByLabel('Nome', { exact: true }).fill('Campo'); await page.waitForTimeout(250); assert.equal((await user()).loadouts.length, 2)
    await page.locator('.campo.linha select').selectOption({ label: 'Casa' }); assert.equal(await page.locator('.lado-a-lado .grupo').count(), 2); await shot(page, 'ferr-loadout')
    await page.getByRole('button', { name: 'Apagar', exact: true }).click(); await page.waitForTimeout(200); assert.equal((await user()).loadouts.length, 1); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(250); assert.equal((await user()).loadouts.length, 2)
    await page.getByRole('button', { name: 'Montar a mochila' }).click(); await page.locator('.kit').waitFor(); const k = (await user()).settings.kit; assert.deepEqual([k.w1, k.w2], ['arma/m416', 'arma/sks'])
  })
  await step('squad: funções, avisos e gravação', async () => {
    await open7('ferramentas/guia/planejador-de-squad'); await page.getByLabel('Jogador 1', { exact: true }).fill('Ana'); for (const [n, a] of [['Ana', 'm416'], ['Jogador 2', 'aug-a3'], ['Jogador 3', 'scar-l']]) await page.getByLabel('Arma principal de ' + n).selectOption('arma/' + a)
    await page.getByText('gastam 5.56mm').waitFor(); await page.getByText('Sem arma escolhida: Jogador 4.').waitFor(); await page.getByLabel('Segunda arma de Jogador 4').selectOption('arma/mk14'); await page.getByText('Longe: Jogador 4.').waitFor(); await page.getByLabel('Função de Ana').selectOption('entry'); await page.getByText('Ninguém decide').waitFor(); await shot(page, 'ferr-squad')
    const q = (await user()).squads; assert.equal(q.length, 1); assert.equal(q[0].players[0].name, 'Ana'); await page.getByTitle('Tirar Jogador 3').click(); assert.equal(await page.locator('.jogador').count(), 3); await page.getByRole('button', { name: 'Jogador', exact: true }).click(); assert.equal(await page.locator('.jogador').count(), 4)
  })
  await step('loot: contagem, margem e aviso de amostra pequena', async () => {
    await open7('ferramentas/guia/amostra-de-loot'); await page.getByRole('button', { name: 'Nova amostra' }).click(); await page.getByLabel('O que você procura').fill('Mira 4x'); await page.waitForTimeout(150)
    for (const b of ['Achei', 'Não achei', 'Não achei', 'Achei']) { await page.getByRole('button', { name: b, exact: true }).click(); await page.waitForTimeout(120) }
    assert.deepEqual((await user()).samples.map(s => [s.item, s.n, s.k]), [['Mira 4x', 4, 2]]); await page.getByText('Amostra pequena').waitFor(); await page.getByLabel('Lugares revistados').fill('100'); await page.getByLabel('Lugares em que achei').fill('20'); await page.waitForTimeout(150); await page.locator('.resultado').getByText('13%').first().waitFor(); assert.equal(await page.getByText('Amostra pequena').count(), 0); await shot(page, 'ferr-loot')
  })
  await step('rotas: traça, mede e mostra o tempo', async () => {
    await open7('ferramentas/guia/mapa-de-trabalho'); await page.waitForTimeout(500); const map = page.locator('.visor-mapa'); await page.getByRole('button', { name: 'Traçar rota' }).click(); await map.scrollIntoViewIfNeeded(); const b = await map.boundingBox(); await page.mouse.click(b.x + b.width / 2 - 40, b.y + b.height / 2 - 90); await page.waitForTimeout(150); await page.mouse.click(b.x + b.width / 2 + 60, b.y + b.height / 2 + 80)
    await page.locator('.cartao').getByText('A pé, perto de').waitFor(); await page.getByRole('button', { name: 'Pronto', exact: true }).click(); assert.equal(await page.locator('.mapa-vista .boletim tbody tr').count(), 1); await shot(page, 'ferr-rotas')
  })
  await step('zona: você, círculo, sorteio e decisão', async () => {
    await open7('ferramentas/guia/simulador-de-zona'); await page.waitForTimeout(700); const say = () => page.locator('.sim-lado .veredito').textContent(), map = page.locator('.visor-mapa'); await shot(page, 'ferr-zona-1')
    assert.match(await say(), /de folga|dentro/); await page.getByLabel('Raio do círculo branco').fill('1000'); const near = await say(); await page.getByLabel('Momento da fase').fill('420'); assert.notEqual(await say(), near); assert.match(await say(), /depois de a zona parar/); assert.equal(await page.locator('.decisoes li.melhor').count(), 1)
    await map.scrollIntoViewIfNeeded(); let b = await map.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); assert.match(await say(), /dentro do círculo branco/); await page.getByText('100%').first().waitFor()
    for (let f = 2; f <= 9; f++) { await page.getByRole('button', { name: `Sortear a fase ${f}` }).click(); await page.waitForTimeout(f === 3 ? 1100 : 150); await page.getByRole('heading', { name: `Fase ${f} de 9` }).waitFor(); if (f === 3) await shot(page, 'ferr-zona-3') }
    assert.ok(await page.getByRole('button', { name: 'Sortear a fase 9' }).isDisabled()); await page.getByRole('button', { name: 'Fase anterior' }).click(); await page.getByRole('heading', { name: 'Fase 8 de 9' }).waitFor(); await page.getByRole('button', { name: 'Sortear de novo' }).click(); await page.getByRole('button', { name: 'Recomeçar' }).click(); await page.getByRole('heading', { name: 'Fase 1 de 9' }).waitFor()
  })
  await step('montagens voltam depois de fechar, e a janela pequena aguenta', async () => {
    await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); const u = await user(); assert.deepEqual([u.loadouts.length, u.squads.length, u.samples.length, u.routes.length], [2, 1, 1, 1]); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 640)); await page.waitForTimeout(300)
    for (const h of ['', '/guia/comparador', '/guia/recuo-por-arma', '/guia/loadout', '/guia/planejador-de-squad', '/guia/amostra-de-loot', '/guia/mapa-de-trabalho', '/guia/simulador-de-zona']) { await open7('ferramentas' + h); await shot(page, 'pequena-ferr-' + (h.split('/')[2] ?? 'lista')); const over = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth }); assert.ok(over <= 0, `${h}: sobra ${over}px`) }
  })
  group = 6
  const see = async h => { await page.evaluate(x => { location.hash = '#/' + x }, h); await page.waitForTimeout(450) }, state = () => page.evaluate(() => window.atlas.user()), fits = async n => { const o = await page.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth }); assert.ok(o <= 0, `${n} rola para o lado: ${o}px`) }
  await step('assistente: exemplo, resposta com fonte e pergunta seguinte', async () => {
    await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); await see('assistente'); await shot(page, 'assist-inicio')
    await page.getByRole('button', { name: 'Como fazer uma rotação segura em Miramar?' }).click(); await page.getByRole('heading', { name: 'Rotação em Miramar' }).waitFor(); await shot(page, 'assist-rotacao'); assert.ok(await page.locator('.origem tbody tr').count() > 0); assert.ok(await page.getByText('Por quê:').count() > 0)
    const box = page.getByLabel('Sua pergunta'); assert.ok(await box.evaluate(e => e === document.activeElement)); await box.fill('E em Erangel?'); await box.press('Enter'); await page.getByRole('heading', { name: 'Rotação em Erangel' }).waitFor(); assert.equal(await page.locator('.anteriores details').count(), 1); await fits('assistente')
  })
  await step('assistente: simples e técnica, contas e o que falta', async () => {
    const box = page.getByLabel('Sua pergunta'); await box.fill('Qual arma devo utilizar para médio alcance?'); await box.press('Enter'); await page.waitForTimeout(200); const rows = () => page.locator('.turno .trecho tbody tr').count(), a = await rows(); await shot(page, 'assist-arma'); await page.getByRole('button', { name: 'Técnica', exact: true }).click(); assert.ok(await rows() > a); await shot(page, 'assist-tecnica'); await page.getByRole('button', { name: 'Simples', exact: true }).click()
    await box.fill('Qual a sensibilidade do TGLTN?'); await box.press('Enter'); await page.getByRole('heading', { name: 'Não encontrei na base' }).waitFor(); await shot(page, 'assist-nao-achou')
    await box.fill('Qual a chance de achar uma AWM?'); await box.press('Enter'); await page.getByText('Taxas oficiais de loot').waitFor()
  })
  await step('assistente: atalhos, conversa mantida e busca que pergunta', async () => {
    await page.locator('.turno .origem tbody th .link').first().click(); await page.waitForTimeout(450); assert.doesNotMatch(await page.evaluate(() => location.hash), /assistente/); await see('assistente'); assert.ok(await page.locator('.anteriores details').count() >= 4)
    await page.keyboard.press('Control+k'); await page.keyboard.type('Quanto dura a fase 3 da ranqueada?'); await page.locator('.perguntar-la').waitFor(); await page.waitForTimeout(250); await shot(page, 'assist-busca'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.locator('.turno .pergunta', { hasText: 'fase 3' }).waitFor()
    await page.getByRole('button', { name: 'Limpar conversa' }).click(); assert.ok(await page.locator('.recentes li').count() >= 5); await page.locator('.recentes').getByRole('button', { name: 'Apagar' }).click(); await page.waitForTimeout(200); assert.equal((await state()).questions.length, 0)
    await page.getByLabel('Sua pergunta').fill('M416 ou Beryl?'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  })
  await step('verificação: nada sai para a rede sem pedido', async () => { assert.equal(web.hits, 0); await see('atualizacoes'); await page.getByRole('heading', { name: 'Ainda não verificado' }).waitFor(); await shot(page, 'verif-antes'); assert.equal(web.hits, 0) })
  await step('verificação: sem resposta não inventa resultado', async () => {
    web.mode = 'fora'; await page.getByRole('button', { name: 'Verificar agora' }).click(); await page.getByText('Nenhuma das duas fontes respondeu agora.').waitFor(); await page.getByRole('heading', { name: 'Ainda não verificado' }).waitFor(); assert.equal((await state()).check, null)
  })
  await step('verificação: base em dia, com uma fonte fora', async () => {
    web.mode = 'steam-fora'; await page.getByRole('button', { name: 'Verificar agora' }).click(); await page.getByRole('heading', { name: 'Nenhuma nota nova além da 44.2' }).waitFor(); await page.getByText('Só uma das duas fontes respondeu').waitFor(); await shot(page, 'verif-em-dia')
  })
  await step('verificação: nota nova avisa em toda parte e não muda a base', async () => {
    const before = await page.evaluate(() => window.atlas.info()); web.mode = 'nova'; await page.getByRole('button', { name: 'Verificar agora' }).click(); await page.getByRole('heading', { name: 'Saiu a 45.1' }).waitFor(); await shot(page, 'verif-nova'); assert.deepEqual(await page.locator('.notas-novas .chip').allTextContents(), ['M416', 'Rondo']); assert.deepEqual(await page.evaluate(() => window.atlas.info()), before)
    await see('armas/arma/m416'); await page.getByText('Pode ter mudado.').waitFor(); await see('armas/arma/sks'); assert.equal(await page.getByText('Pode ter mudado.').count(), 0); await see('assistente'); await page.getByText('a nota da 45.1 cita este item').waitFor(); await see('painel'); await page.getByText('1 nota oficial fora da base: 45.1').waitFor(); await shot(page, 'verif-painel')
    web.mode = 'fora'; await see('atualizacoes'); await page.getByRole('button', { name: 'Verificar agora' }).click(); await page.getByText('O resultado acima é o da verificação anterior.').waitFor(); await page.getByRole('heading', { name: 'Saiu a 45.1' }).waitFor()
  })
  await step('atualizações: filtro por assunto e procedência', async () => {
    const all = await page.locator('.lista-up article').count(); assert.equal(all, 7); await page.getByRole('button', { name: 'Mapas', exact: true }).last().click(); assert.ok(await page.locator('.lista-up article').count() < all); assert.ok(await page.locator('.lista-up li').count() > 0); await page.locator('.lista-up').scrollIntoViewIfNeeded(); await shot(page, 'verif-filtro'); await page.locator('.lista-fontes summary').click(); assert.ok(await page.locator('.lista-fontes li').count() > 20); await page.locator('.procedencia').scrollIntoViewIfNeeded(); await shot(page, 'verif-fontes')
  })
  await step('verificação ao abrir: só ligada, uma vez por dia; janela pequena', async () => {
    const reopen = async () => { await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); await page.waitForTimeout(500) }
    web.mode = 'nova'; let n = web.hits; await reopen(); assert.equal(web.hits, n); await see('atualizacoes'); await page.getByLabel('Verificar ao abrir o Atlas').check(); await page.waitForTimeout(200); await reopen(); assert.equal(web.hits, n, 'verificou de novo no mesmo dia')
    await app.close(); const db = new DatabaseSync(join(data, 'user.db')); db.exec("UPDATE checks SET at='2026-01-01T00:00:00.000Z', json=json_set(json,'$.at','2026-01-01T00:00:00.000Z')"); db.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); await page.waitForTimeout(500); assert.equal(web.hits, n + 3, 'não verificou depois de um dia'); assert.notEqual((await state()).check.at, '2026-01-01T00:00:00.000Z')
    assert.equal((await state()).settings.autoCheck, true); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 640)); await page.waitForTimeout(300)
    await see('atualizacoes'); await shot(page, 'pequena-atualizacoes'); await fits('atualizações'); await see('assistente'); await shot(page, 'pequena-assist-inicio'); await fits('assistente')
    for (const q of ['Quais acessórios colocar na SLR?', 'Como estruturar uma equipe competitiva?', 'Quantos tiros de AKM para derrubar com colete 2 a 100 m?', 'Qual o veículo mais rápido de Erangel?']) { await page.getByLabel('Sua pergunta').fill(q); await page.keyboard.press('Enter'); await page.waitForTimeout(250); await fits(q); await shot(page, 'pequena-assist-' + q.split(' ')[1]) }
  })
  group = 7
  await step('coleções: criar por uma ficha, guardar marca e rota, ordenar, desfazer', async () => {
    const cols = () => page.evaluate(() => window.atlas.user().then(u => u.collections)), hash = h => page.evaluate(h => { location.hash = h }, '#/' + h).then(() => page.waitForTimeout(450))
    await hash('armas/arma/beryl-m762'); await page.getByRole('button', { name: 'Coleção', exact: true }).click(); await page.getByLabel('Nome da nova coleção').fill('Ranqueada em Miramar'); await shot(page, 'colecao-janela'); await page.keyboard.press('Enter'); await page.getByRole('checkbox', { name: 'Ranqueada em Miramar' }).waitFor()
    assert.ok(await page.getByRole('checkbox', { name: 'Ranqueada em Miramar' }).isChecked()); await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Em 1 coleção' }).waitFor(); assert.equal(await page.locator('dialog').count(), 0)
    await page.evaluate(async () => { const at = new Date().toISOString(); await window.atlas.saveMark({ id: 'marca-t1', map: 'miramar', kind: 'loot', x: .4, y: .4, name: 'Galpão', note: '', at }); await window.atlas.saveRoute({ id: 'rota-t1', map: 'miramar', kind: 'carro', name: 'Saída norte', note: '', points: [{ x: .4, y: .4 }, { x: .5, y: .3 }], at }); await window.atlas.saveBuild('loadout', { id: 'load-t1', at, name: 'Longe e perto', guns: [{ w: 'arma/m416', parts: {} }, { w: 'arma/kar98k', parts: {} }] }) })
    await page.reload(); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); await hash('mapas/mapa/miramar'); await page.getByTitle('Pôr Galpão em uma coleção').click(); await page.getByRole('checkbox', { name: 'Ranqueada em Miramar' }).check(); await page.getByRole('button', { name: 'Pronto' }).click()
    await hash('favoritos'); await page.locator('.colecoes li button').click(); await page.getByLabel('Observações').fill('Levar fumaça a mais'); await page.getByTitle('Acrescentar Longe e perto').click(); await page.getByTitle('Acrescentar Saída norte').click()
    await page.getByLabel('Procurar no Atlas para acrescentar').fill('zona azul'); await page.getByTitle('Acrescentar Zona azul').click(); await page.locator('.guardados li').nth(4).waitFor(); await shot(page, 'colecao')
    const names = () => page.locator('.guardados b').allTextContents(); assert.deepEqual(await names(), ['Beryl M762', 'Galpão', 'Longe e perto', 'Saída norte', 'Zona azul'])
    await page.getByTitle('Subir Zona azul').click(); await page.waitForTimeout(150); assert.equal((await names())[3], 'Zona azul'); await page.getByTitle('Tirar Galpão da coleção').click(); await page.waitForTimeout(150); assert.equal((await names()).length, 4); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(150); assert.equal((await names()).length, 5)
    await page.locator('.guardados .abre', { hasText: 'Galpão' }).click(); await page.getByRole('group', { name: 'Marca', exact: true }).waitFor(); assert.equal(await page.getByLabel('Nome', { exact: true }).inputValue(), 'Galpão')
    await hash('favoritos/colecao/' + (await cols())[0].id); await page.locator('.guardados .abre', { hasText: 'Longe e perto' }).click(); await page.waitForTimeout(400); assert.equal(await page.getByLabel('Nome', { exact: true }).inputValue(), 'Longe e perto')
    // Item apagado do Atlas some da lista sem quebrar a tela.
    await hash('mapas/mapa/miramar'); await page.getByTitle('Apagar Galpão').click(); await hash('favoritos/colecao/' + (await cols())[0].id); await page.getByText('1 item foi apagado').waitFor(); await page.getByRole('button', { name: 'Limpar' }).click(); await page.waitForTimeout(150); assert.equal((await cols())[0].items.length, 4); assert.equal((await cols())[0].note, 'Levar fumaça a mais')
    await page.keyboard.press('Control+k'); await page.keyboard.type('ranqueada em'); await page.locator('.achados .collection button').click(); await page.getByRole('heading', { level: 1, name: 'Ranqueada em Miramar' }).waitFor()
    await page.getByRole('button', { name: 'Apagar coleção' }).click(); await page.waitForTimeout(200); assert.equal((await cols()).length, 0); await page.getByRole('button', { name: 'Desfazer' }).click(); await page.waitForTimeout(200); assert.equal((await cols()).length, 1); await hash('favoritos'); await shot(page, 'favoritos-colecoes')
  })
  await step('teclado: foco segue a página e a janela prende o Tab', async () => {
    await page.evaluate(() => { location.hash = '#/armas' }); await page.waitForTimeout(450); await page.locator('main table tbody button').first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(450)
    assert.match(await page.evaluate(() => location.hash), /arma\//); assert.ok(await page.evaluate(() => document.querySelector('main').contains(document.activeElement)), 'o foco se perdeu')
    await page.getByRole('button', { name: /coleç/i }).first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150); for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog'))) } await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' })
  })
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h])
  await step('janela, tamanho da interface e coleção voltam como estavam', async () => {
    await page.keyboard.press('Control+='); await page.waitForTimeout(200); assert.equal((await page.evaluate(() => window.atlas.user())).settings.scale, 110); await size(1100, 700); await page.waitForTimeout(200); const width = await page.evaluate(() => innerWidth); await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' })
    assert.ok(Math.abs(await page.evaluate(() => innerWidth) - width) <= 2); assert.deepEqual(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize()), [1100, 700]); assert.equal((await page.evaluate(() => window.atlas.user())).collections[0].name, 'Ranqueada em Miramar')
    await page.keyboard.press('Control+0'); await page.waitForTimeout(200); assert.equal((await page.evaluate(() => window.atlas.user())).settings.scale, 100)
  })
  const PAGES = ['painel', 'enciclopedia', 'fundamentos', 'mapas', 'mapas/mapa/erangel', 'drops', 'mochila', 'estrategias', 'estrategias/guia/rotacoes', 'armas', 'armas/arma/m416', 'acessorios', 'granadas', 'veiculos', 'combate', 'academia', 'competitivo', 'competitivo/diario', 'ferramentas', 'ferramentas/guia/comparador', 'ferramentas/guia/recuo-por-arma', 'ferramentas/guia/loadout', 'ferramentas/guia/planejador-de-squad', 'ferramentas/guia/simulador-de-zona', 'assistente', 'favoritos', 'competitivo/importar', 'atualizacoes', 'configuracoes']
  /** Confere em cada tela: nada cortado, todo controle com nome, texto legível sobre o fundo. */
  const audit = async tag => { await page.evaluate(() => window.atlas.setFavorite('arma/m416', true).then(() => window.atlas.setNote('arma/m416', 'Nota comprida o bastante para quebrar a linha em qualquer janela.'))); const bad = []; for (const h of PAGES) { await page.evaluate(h => { location.hash = '#/' + h }, h); await page.waitForTimeout(260); await shot(page, `${tag}-${h.replaceAll('/', '_')}`); bad.push(...(await page.evaluate(() => {
    const m = document.querySelector('main'), out = [], vis = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 2
    if (!m.querySelector('h1')) out.push('sem título'); if (m.querySelector('.fatal')) out.push('tela não existe'); if (m.scrollWidth > m.clientWidth) out.push(`sobra ${m.scrollWidth - m.clientWidth}px`)
    const l = document.querySelector('.lado'); if (l.scrollWidth > l.clientWidth) out.push('menu cortado')
    for (const e of document.querySelectorAll('button,a[href],input,select,textarea')) if (vis(e) && !(e.textContent.trim() || e.title || e.ariaLabel || e.labels?.length || e.getAttribute('aria-labelledby'))) out.push('sem nome: ' + e.outerHTML.slice(0, 90))
    const cv = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
    const lum = c => c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), over = (a, b) => a.slice(0, 3).map((v, i) => v * a[3] + b[i] * (1 - a[3])), seen = new Set()
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const e = n.parentElement; if (!n.data.trim() || !vis(e) || e.closest('svg,[role=img],.visor,.placa,[disabled],[aria-hidden=true],.oculto,.pular')) continue
      const layers = []; let pic = false; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none') pic = true; const c = rgb(s.backgroundColor); if (c[3]) { layers.push(c); if (c[3] > .99) break } } if (pic) continue
      let bg = [255, 255, 255]; for (const l of layers.reverse()) bg = over(l, bg); const s = getComputedStyle(e), fg = over(rgb(s.color), bg), [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x), r = (a + .05) / (b + .05), px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.6 && +s.fontWeight >= 700), k = e.className + s.color + bg
      if (r < (big ? 3 : 4.5) && !seen.has(k)) { seen.add(k); out.push(`contraste ${r.toFixed(1)}: "${n.data.trim().slice(0, 30)}" ${e.tagName}.${e.className}`) } }
    return out })).map(x => `${h}: ${x}`)) } assert.deepEqual(bad, [], tag) }
  group = 8
  await step('todas as telas: nada cortado, controles com nome e contraste', () => audit('normal'))
  group = 9
  await step('todas as telas na janela pequena', async () => { await size(960, 640); await audit('pequena') })
  group = 10
  await step('todas as telas na janela pequena com a interface em 125%', async () => { await size(960, 640); await page.keyboard.press('Control+='); await page.waitForTimeout(150); await page.keyboard.press('Control+='); await page.waitForTimeout(200); assert.equal((await page.evaluate(() => window.atlas.user())).settings.scale, 125); await audit('ampliada') })
  group = 11
  const config = async () => { await page.evaluate(() => { location.hash = '#/painel' }); await page.waitForTimeout(300); await page.evaluate(() => { location.hash = '#/configuracoes' }); await page.waitForTimeout(400) }, phase = () => page.evaluate(() => window.atlas.updateState().then(s => s.phase))
  await step('atualização: avisa ao abrir, mostra o que muda e deixa cancelar', async () => {
    await page.getByRole('button', { name: 'Atualizar para 9.9.9' }).click(); await page.getByText('Saiu a versão 9.9.9').waitFor(); await page.getByText('Mapa novo de teste').waitFor(); await shot(page, 'versao-nova')
    gh.mode = 'lento'; await page.getByRole('button', { name: 'Atualizar agora' }).click(); await page.getByText('Baixando. Você pode continuar').waitFor(); await page.waitForTimeout(900); await shot(page, 'versao-baixando'); await page.evaluate(() => { location.hash = '#/armas' }); await page.getByRole('button', { name: /^Baixando \d+%$/ }).click()
    await page.getByRole('button', { name: 'Cancelar' }).click(); await page.getByRole('button', { name: 'Atualizar agora' }).waitFor(); assert.ok(!existsSync(join(data, 'atualizacao', 'PUBG-Atlas-Setup-9.9.9.exe.part')))
  })
  await step('atualização: arquivo trocado, queda no meio e site fora não instalam nada', async () => {
    gh.mode = 'trocado'; await page.getByRole('button', { name: 'Atualizar agora' }).click(); await page.getByText('chegou diferente do publicado').waitFor(); await shot(page, 'versao-erro'); assert.deepEqual(readdirSync(join(data, 'atualizacao')), [])
    gh.mode = 'cai'; await page.getByRole('button', { name: 'Tentar de novo' }).click(); await page.getByText('O download parou no meio').waitFor(); assert.deepEqual(readdirSync(join(data, 'atualizacao')), []); assert.equal(existsSync(ran), false)
    const back = async m => { gh.mode = m; await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); await page.waitForTimeout(500) }
    await back('fora'); assert.equal(await page.locator('.nova-versao').count(), 0); await config(); await page.getByText('Procura no GitHub se saiu').waitFor(); await page.getByRole('button', { name: 'Procurar versão nova' }).click(); await page.getByText('O GitHub respondeu com erro 503').waitFor()
    gh.mode = 'igual'; await page.getByRole('button', { name: 'Procurar versão nova' }).click(); await page.getByText('Você está com a versão mais nova.').waitFor(); await shot(page, 'versao-em-dia')
    await page.getByLabel('Procurar versão nova ao abrir').uncheck(); await page.waitForTimeout(150); const n = gh.hits; await back('nova'); assert.equal(gh.hits, n, 'consultou com a busca desligada')
  })
  await step('atualização: um clique baixa, confere, guarda backup, abre o instalador e fecha o Atlas', async () => {
    await page.evaluate(() => { location.hash = '#/armas/arma/m416' }); await page.waitForTimeout(400); await page.evaluate(() => window.atlas.setFavorite('arma/m416', true)); await config(); await page.getByRole('button', { name: 'Procurar versão nova' }).click(); await page.getByRole('button', { name: 'Atualizar agora' }).waitFor()
    const closed = new Promise(ok => app.once('close', ok)); await page.getByRole('button', { name: 'Atualizar agora' }).click(); await closed
    for (let i = 0; i < 40 && !existsSync(ran); i++) await new Promise(r => setTimeout(r, 100)); assert.equal(readFileSync(ran, 'utf8').trim(), '--updated /S --force-run'); assert.ok(readdirSync(join(data, 'backups')).some(f => f.endsWith('antes-de-instalar.db')))
    // O instalador falso não trocou o aplicativo: a próxima abertura precisa dizer isso, uma vez só.
    ;({ app, page } = await open()); await page.waitForSelector('main h1'); await page.getByText('A instalação da versão 9.9.9 não terminou').waitFor(); const u = await page.evaluate(() => window.atlas.user()); assert.equal(u.favorites.length, 1); assert.equal(await phase(), 'parado')
    await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForTimeout(600); assert.equal(await page.getByText('não terminou').count(), 0)
  })
  group = 12
  const to = async h => { await page.evaluate(h => { location.hash = '#/' + h }, h); await page.waitForTimeout(500) }, imp = n => page.getByRole('button', { name: n }), flights = () => page.evaluate(() => window.atlas.flights())
  await step('importar: chave estranha é recusada, a boa fica cifrada e fora da exportação', async () => {
    await to('drops'); await page.getByText('Importe partidas terminadas para ver').waitFor(); await to('competitivo/importar'); await shot(page, 'importar-sem-chave')
    await page.getByLabel('Sua chave').fill('qualquer coisa'); await imp('Guardar chave').click(); await page.getByText('não parece uma chave').waitFor()
    await page.getByLabel('Sua chave').fill(KEY); await imp('Guardar chave').click(); await page.getByText('Chave guardada').waitFor()
    assert.ok(!readFileSync(join(data, 'chave-pubg.bin')).includes(KEY), 'a chave ficou legível no disco'); assert.ok(!JSON.stringify(await page.evaluate(async () => [await window.atlas.user(), await window.atlas.importState()])).includes(KEY))
  })
  await step('importar: nome errado, chave recusada e registro quebrado explicam o que houve', async () => {
    assert.ok(await imp('Importar as minhas').isDisabled()); await page.getByLabel('Seu nome no jogo').fill('jogador_1'); await imp('Importar as minhas').click(); await page.getByText('A API não achou jogador_1').waitFor()
    pubg.mode = 'chave'; await imp('Importar as minhas').click(); await page.getByText('A API recusou a chave').waitFor(); pubg.mode = 'quebra'; await page.getByLabel('Seu nome no jogo').fill('Jogador_1'); await imp('Importar as minhas').click(); await page.getByText('A importação falhou').waitFor(); assert.equal((await flights()).length, 0); pubg.mode = 'espera'
  })
  await step('importar: as minhas entram com lugar, abates e quem caiu perto, mesmo após a espera da API', async () => {
    await imp('Importar as minhas').click(); await page.getByText('5 partidas importadas.').waitFor({ timeout: 15000 }); const f = await flights(); assert.equal(f.length, 5); assert.deepEqual(f[0].me, { place: 4, kills: 2, land: [.5, .5], near: 5 })
    assert.ok(pubg.auth.every(a => a === 'Bearer ' + KEY)); assert.equal(pubg.open, 0, 'mandou a chave para onde não precisa'); await imp('Importar as minhas').click(); await page.getByText('Nenhuma partida nova').waitFor(); assert.equal((await flights()).length, 5)
  })
  await step('importar: amostra pode parar no meio e continua depois, só do mapa pedido', async () => {
    await page.locator('.dois select').nth(1).selectOption('erangel'); pubg.mode = 'lento'; await imp('Importar amostra').click(); await page.getByText(/^[1-9]\d* de 25/).waitFor(); await shot(page, 'importar-andamento'); await imp('Parar').click(); await page.getByText('Importação interrompida').waitFor(); const n = (await flights()).length; assert.ok(n > 5 && n < 30, String(n))
    pubg.mode = 'ok'; await imp('Importar amostra').click(); await page.getByText(/partidas importadas\./).waitFor({ timeout: 15000 }); const f = await flights(); assert.ok(f.length > n && f.every(x => x.map === 'erangel' && x.a)); await imp('Importar amostra').click(); await page.getByText(/partidas importadas\.|Nenhuma partida nova/).waitFor(); await page.waitForTimeout(300)
    assert.equal((await flights()).length, 41); await shot(page, 'importar-pronto')
  })
  await step('drops: rotas repetidas viram poucas linhas, e escolher uma calcula o salto', async () => {
    await imp('Erangel').click(); await page.waitForTimeout(700); const li = page.locator('.salvas li'); assert.equal(await li.count(), 3, 'dois caminhos, um deles nos dois sentidos'); await page.getByText('De 41 partidas com rota').waitFor(); await shot(page, 'rotas-salvas'); await page.locator('.salvas').scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('.salvas').scrollIntoView()); await page.waitForTimeout(200); await shot(page, 'rotas-lista'); await page.evaluate(() => document.querySelector('main').scrollTo(0, 0))
    const lines = () => page.locator('.visor-mapa path.leaflet-interactive').count(); assert.equal(await lines(), 2); await page.getByLabel('Mostrar rotas salvas').uncheck(); await page.waitForTimeout(150); assert.equal(await lines(), 0); await page.getByLabel('Mostrar rotas salvas').check(); await page.waitForTimeout(150)
    await li.first().getByRole('button').click(); await page.waitForTimeout(300); assert.equal(await lines(), 0); await page.getByLabel('Quero cair em').selectOption('Pochinki'); await page.locator('.veredito').waitFor(); assert.match(await page.locator('.veredito').textContent(), /Pochinki/); await shot(page, 'rota-real-escolhida')
    await page.locator('.salvas li').nth(1).getByRole('button').click(); await page.waitForTimeout(200); assert.equal(await page.locator('.salvas [aria-pressed=true]').count(), 2); await imp('Ver todas no mapa').click(); await page.waitForTimeout(200); assert.equal(await lines(), 2)
    await page.locator('.visor-mapa path.leaflet-interactive').first().dispatchEvent('click'); await page.waitForTimeout(250); assert.equal(await page.locator('.veredito').count(), 1, 'clicar na linha escolhe a rota')
    await imp('Só as minhas').click(); await page.getByText('De 5 partidas com rota').waitFor(); await page.getByLabel('O avião vai').selectOption('2'); await page.waitForTimeout(150); assert.equal(await page.locator('.salvas li [aria-pressed=true]').count(), 0)
  })
  await step('importar: tudo volta ao reabrir, e apagar guarda um backup antes', async () => {
    await app.close(); ({ app, page } = await open()); await page.waitForSelector('main h1'); await page.waitForSelector('.boot', { state: 'detached' }); assert.equal((await flights()).length, 41); await to('competitivo/importar'); await page.getByText('Chave guardada').waitFor()
    await imp('Apagar partidas importadas').click(); await imp('Apagar 41 partidas').click(); await page.waitForTimeout(400); assert.equal((await flights()).length, 0); assert.ok(readdirSync(join(data, 'backups')).some(f => f.endsWith('antes-de-apagar-partidas.db'))); await imp('Apagar chave').click(); await page.getByLabel('Sua chave').waitFor(); assert.ok(!existsSync(join(data, 'chave-pubg.bin')))
  })
  assert.deepEqual(errors, [], 'erros no console')
  console.log('Tudo certo. Telas em', shots)
} catch (e) { await shot(page, 'falha-' + part).catch(() => {}); console.error('FALHOU', e, errors, shots); process.exitCode = 1 }
finally { await app.close().catch(() => {}); if (server) server.close(); if (hub) { hub.closeAllConnections(); hub.close() } if (game) { game.closeAllConnections(); game.close() } }
