import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DIST = path.join(ROOT, 'dist')
const RADIO_SRC = path.join(ROOT, 'public', 'audio', 'radio')
const OUT = path.join(ROOT, 'demo-bundle')
const OUT_DIST = path.join(OUT, 'dist')
const OUT_RADIO = path.join(OUT_DIST, 'audio', 'radio')

const REQUIRED_MP3S = [
  'blonded-pink-white.mp3',
  'nujabes-luvsic3.mp3',
  'vice-midnight-city.mp3'
]

if (!fs.existsSync(DIST)) {
  console.error('缺少 dist/ 目录，请先运行 npm run build')
  process.exit(1)
}

fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(OUT_DIST, { recursive: true })
fs.cpSync(DIST, OUT_DIST, { recursive: true })
fs.mkdirSync(OUT_RADIO, { recursive: true })

let mp3Total = 0
for (const name of REQUIRED_MP3S) {
  const dst = path.join(OUT_RADIO, name)
  const src = path.join(RADIO_SRC, name)
  if (!fs.existsSync(dst) && fs.existsSync(src)) {
    fs.copyFileSync(src, dst)
  }
  if (!fs.existsSync(dst)) {
    console.warn(`[WARN] 缺少电台音频文件：${name}`)
  } else {
    const size = fs.statSync(dst).size
    mp3Total += size
    console.log(`[OK] MP3 已打入演示包：${name} (${(size / 1024 / 1024).toFixed(2)} MB)`)
  }
}

const serverCode = `import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, 'dist')
const PORT = Number(process.env.PORT || 4181)
const HOST = '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.vrm': 'application/octet-stream',
  '.fbx': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
}

function safePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0])
  const rel = clean === '/' ? '/index.html' : clean
  const full = path.normalize(path.join(DIST, rel))
  if (!full.startsWith(DIST)) return null
  return full
}

const server = http.createServer((req, res) => {
  const full = safePath(req.url || '/')
  if (!full || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404)
    res.end('Not Found')
    return
  }
  const stat = fs.statSync(full)
  const ext = path.extname(full).toLowerCase()
  const type = MIME[ext] || 'application/octet-stream'
  const range = req.headers.range

  if (range) {
    const m = /^bytes=(\\d*)-(\\d*)$/.exec(range)
    if (m) {
      const start = m[1] ? Number(m[1]) : 0
      const end = m[2] ? Math.min(stat.size - 1, Number(m[2])) : stat.size - 1
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          'Content-Type': type,
          'Accept-Ranges': 'bytes',
          'Content-Range': \`bytes \${start}-\${end}/\${stat.size}\`,
          'Content-Length': end - start + 1,
          'Cache-Control': 'no-cache'
        })
        fs.createReadStream(full, { start, end }).pipe(res)
        return
      }
    }
  }

  res.writeHead(200, {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache'
  })
  fs.createReadStream(full).pipe(res)
})

server.listen(PORT, HOST, () => {
  console.log(\`CUHKSZ 3D Campus Demo 已就绪：http://\${HOST}:\${PORT}/\`)
  console.log(\`如遇低配核显电脑，可打开轻负载版：http://\${HOST}:\${PORT}/?demoSafe=1\`)
  console.log('演示期间请勿关闭此黑框窗口；按 Ctrl+C 可退出。')
})
`

const batCode = `@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 18+ 后再双击运行！
  pause
  exit /b 1
)
echo 正在启动 CUHKSZ 3D Campus 离线演示服务（端口 4181）...
start "" http://127.0.0.1:4181/
node serve-demo.mjs
pause
`

const readmeText = `CUHKSZ 3D Campus Sandbox 离线演示包（自带 3 首电台 MP3）
========================================================

一、使用方式（整包拷进 U 盘即可，全程脱网可用）
1. 将整个 demo-bundle 文件夹复制到演示电脑任意目录；
2. 双击「启动CUHKSZ校园演示.bat」自动打开浏览器访问 http://127.0.0.1:4181/ ；
   （如果现场电脑核显较弱，手动访问 http://127.0.0.1:4181/?demoSafe=1 即可切换轻负载模式）
3. 演示期间不要关闭弹出的黑色终端窗口。

二、现场演示常用键与救场键
- W/A/S/D：移动（Shift 冲刺，Space 跳跃）
- E：骑单车 / 买能量饮料 / 进出教学楼和教室 / 与同学聊天
- M：切换校园电台（3 首真实 MP3，开台自动压低蝉鸣底噪）
- Tab：打开/关闭 iFruit 手机（地图传送 / 拍照 / 电台 / 清星）
- G：查看 4 景打卡进度与毕业明信片
- F：触发违规事件（走路/骑车看手机 -> 保卫处追捕）
- 1 / 2 / 3 / 4：四大核心地标一键传送救场（1 Teaching B / 2 中央大道 / 3 图书馆 / 4 01 班教室）
- R：清星复位
`

fs.writeFileSync(path.join(OUT, 'serve-demo.mjs'), serverCode, 'utf8')
fs.writeFileSync(path.join(OUT, '启动CUHKSZ校园演示.bat'), batCode, 'utf8')
fs.writeFileSync(path.join(OUT, '演示前必读.txt'), readmeText, 'utf8')

console.log(`[DONE] 离线演示包已生成至：${OUT}`)
console.log(`[DONE] 电台 MP3 总计：${(mp3Total / 1024 / 1024).toFixed(2)} MB`)
