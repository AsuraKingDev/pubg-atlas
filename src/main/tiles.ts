import { net, protocol } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { log } from './log'

/** Precisa rodar antes de o aplicativo ficar pronto. */
export const registerScheme = () => protocol.registerSchemesAsPrivileged([{ scheme: 'atlas', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

const PATH = /^\/[a-z-]+\/(mini|[0-3]\/[0-7]_[0-7])\.webp$/
/** atlas://mapas/erangel/3/4_2.webp: só entrega imagens de mapa, nunca outro arquivo do disco. */
export function serveTiles(dir: string) {
  protocol.handle('atlas', async req => {
    const u = new URL(req.url)
    if (u.host !== 'mapas' || !PATH.test(u.pathname)) return new Response(null, { status: 404 })
    try {
      const r = await net.fetch(pathToFileURL(join(dir, u.pathname)).href)
      return new Response(r.body, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=31536000' } })
    } catch (e) { log('erro', `Imagem de mapa ausente: ${u.pathname}`, e); return new Response(null, { status: 404 }) }
  })
}
