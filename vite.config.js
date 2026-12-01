import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

// preview 只服务 dist，仓库根的 data/*.json 不会被带上；构建时复制进 dist/data
function copyDataDir() {
  return {
    name: 'copy-data-dir',
    apply: 'build',
    closeBundle() {
      const src = path.resolve('data')
      const dest = path.resolve('dist/data')
      if (!fs.existsSync(src)) return
      fs.mkdirSync(dest, { recursive: true })
      for (const name of fs.readdirSync(src)) {
        if (name.endsWith('.json')) {
          fs.copyFileSync(path.join(src, name), path.join(dest, name))
        }
      }
    }
  }
}

export default defineConfig({
  plugins: [copyDataDir()],
  server: {
    host: '127.0.0.1',
    port: 5181,
    strictPort: true,
    watch: { ignored: ['**/.tmpdir/**', '**/*.tmp'] }
  },
  build: { target: 'es2020', outDir: 'dist' }
})
