import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

let file: string | null = null
export function initLog(dir: string) {
  mkdirSync(dir, { recursive: true })
  file = join(dir, 'atlas.log')
  if (existsSync(file) && statSync(file).size > 1_000_000) renameSync(file, join(dir, 'atlas.old.log'))
}
export function log(level: 'info' | 'erro', message: string, error?: unknown) {
  const detail = error instanceof Error ? ` | ${error.stack ?? error.message}` : error ? ` | ${String(error)}` : ''
  const line = `${new Date().toISOString()} ${level} ${message}${detail}\n`
  if (file) try { appendFileSync(file, line) } catch { /* log nunca derruba o app */ }
  if (level === 'erro') console.error(line)
}
