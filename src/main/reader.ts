import { parentPort } from 'node:worker_threads'
import { gunzipSync } from 'node:zlib'
import { readTelemetry } from '../shared/flight'

/** Lê o registro da partida fora do processo principal: são dezenas de MB e a janela travaria. */
parentPort!.on('message', ({ n, data, extentCm, account }: { n: number; data: ArrayBuffer; extentCm: number; account: string | null }) => {
  try {
    const raw = Buffer.from(data), text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw, { maxOutputLength: 400_000_000 }) : raw
    parentPort!.postMessage({ n, ok: readTelemetry(JSON.parse(text.toString('utf8')), extentCm, account) })
  } catch (e) { parentPort!.postMessage({ n, error: e instanceof Error ? e.message : String(e) }) }
})
