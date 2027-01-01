import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

/** O recarregamento do Vite usa script embutido e WebSocket; o aplicativo final não permite nenhum dos dois. */
const devCsp = {
  name: 'dev-csp', apply: 'serve' as const,
  transformIndexHtml: (html: string) => html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace("connect-src 'self'", "connect-src 'self' ws://localhost:*"),
}

export default defineConfig({
  main: { build: { rollupOptions: { input: 'src/main/index.ts' } } },
  preload: { build: { rollupOptions: { input: 'src/preload/index.ts', output: { format: 'cjs', entryFileNames: 'index.cjs' } } } },
  renderer: { root: 'src/renderer', plugins: [react(), devCsp], build: { minify: true, rollupOptions: { input: 'src/renderer/index.html' } } },
})
