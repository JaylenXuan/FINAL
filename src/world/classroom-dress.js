import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 教学楼 B 室内精细装修（W4-2）
 *
 * 覆盖范围：
 * 1. 01 班演示主教室（id === 'classroom'）：水磨石/木纹复合地砖、暖木护墙板与后墙吸音木格栅、
 *    「CUHK(SZ) AIE1101 期末展示」自发光投影大屏、两侧手写粉笔公式/通知黑板与木粉笔槽、
 *    讲台低模笔记本/麦克风/课本、圆形教室挂钟、左墙 3 扇通高铝合金采光大窗+百叶帘+校园窗景、
 *    6 盏嵌入式铝合金格栅 LED 灯盘 + 2 个空调风口 + 吊装投影仪、6 张课桌微细节（严格避让 3 名同学模型）。
 * 2. 02–08 间主题教室：共用窗景框（05 班中窗避让靠左墙书架）、护墙板、格栅吊顶灯盘与挂钟（02 班避让前墙考场钟）。
 * 3. 教学楼 B 独立室内走廊（4900, 0, 5000）：南墙整排校园景观窗（避让 EXIT 玻璃门）、
 *    北墙门间 4 幅港中深校园主题高清海报、浅灰抛光石材拼缝地砖、连续 LED 灯带与筒灯、
 *    角落贴墙饮水机与红色消防栓箱（零通行阻挡）。
 *
 * 性能约束：
 * - 全部同材质几何合批，整套室内装饰总 draw call = 14（<= 16）；
 * - 零新增 PointLight / SpotLight；
 * - 100% 离线程序化 CanvasTexture，零外链资源。
 */

// 确定性伪随机，避免每次刷新纹理噪点跳变
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(w, h) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  return { cv, ctx: cv.getContext('2d') }
}

function finishTexture(cv, { srgb = true, repeat = null, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(cv)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat[0], repeat[1])
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
  }
  tex.anisotropy = anisotropy
  return tex
}

/* ==================== 程序化 CanvasTexture 工厂 ==================== */

/** 01 班教室：暖灰水磨石 + 浅木纹拼条复合地砖（含 bump + roughness） */
function createClassroomFloorTextures() {
  const size = 1024
  const { cv: colorCv, ctx: c } = makeCanvas(size, size)
  const { cv: bumpCv, ctx: b } = makeCanvas(size, size)
  const { cv: roughCv, ctx: r } = makeCanvas(size, size)
  const rand = mulberry32(110101)

  // 底色：暖灰水磨石
  c.fillStyle = '#c8c0b4'
  c.fillRect(0, 0, size, size)
  b.fillStyle = '#868686'
  b.fillRect(0, 0, size, size)
  r.fillStyle = '#9c9c9c' // ~0.61 roughness
  r.fillRect(0, 0, size, size)

  const cols = 4
  const rows = 4
  const tw = size / cols
  const th = size / rows

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x0 = gx * tw
      const y0 = gy * th
      const isWoodBand = gy === 0 && gx % 2 === 0
      const shade = (rand() - 0.5) * 10
      if (isWoodBand) {
        // 点缀浅木纹复合条纹砖
        c.fillStyle = `rgb(${Math.round(192 + shade)}, ${Math.round(170 + shade)}, ${Math.round(142 + shade)})`
        c.fillRect(x0 + 2, y0 + 2, tw - 4, th - 4)
        for (let k = 0; k < 28; k++) {
          const ly = y0 + 4 + (k / 28) * (th - 8)
          c.strokeStyle = `rgba(115,82,48,${0.08 + rand() * 0.12})`
          c.lineWidth = 1.5 + rand() * 2
          c.beginPath()
          c.moveTo(x0 + 2, ly)
          c.bezierCurveTo(
            x0 + tw * 0.35, ly + (rand() - 0.5) * 4,
            x0 + tw * 0.65, ly + (rand() - 0.5) * 4,
            x0 + tw - 2, ly
          )
          c.stroke()
        }
        r.fillStyle = '#b0b0b0'
        r.fillRect(x0 + 2, y0 + 2, tw - 4, th - 4)
      } else {
        // 暖灰水磨石砖面
        c.fillStyle = `rgb(${Math.round(202 + shade)}, ${Math.round(196 + shade)}, ${Math.round(185 + shade)})`
        c.fillRect(x0 + 2, y0 + 2, tw - 4, th - 4)
        // 水磨石骨料碎点
        const chips = ['#8e877c', '#dfd9ce', '#6f6b64', '#b89f82', '#ebe6dc', '#5f5b55']
        for (let i = 0; i < 65; i++) {
          const cx = x0 + 8 + rand() * (tw - 16)
          const cy = y0 + 8 + rand() * (th - 16)
          const rad = 1.5 + rand() * 4.5
          c.fillStyle = chips[Math.floor(rand() * chips.length)]
          c.beginPath()
          c.ellipse(cx, cy, rad, rad * (0.55 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2)
          c.fill()
          b.fillStyle = rand() > 0.5 ? '#969696' : '#787878'
          b.fillRect(cx - 1, cy - 1, 2.5, 2.5)
        }
        r.fillStyle = `rgb(${132 + Math.round(shade)},${132 + Math.round(shade)},${132 + Math.round(shade)})`
        r.fillRect(x0 + 3, y0 + 3, tw - 6, th - 6)
      }

      // 拼缝凹槽
      c.strokeStyle = '#9b9387'
      c.lineWidth = 4
      c.strokeRect(x0 + 1, y0 + 1, tw - 2, th - 2)
      b.strokeStyle = '#303030'
      b.lineWidth = 5
      b.strokeRect(x0 + 1, y0 + 1, tw - 2, th - 2)
      r.strokeStyle = '#e8e8e8'
      r.lineWidth = 5
      r.strokeRect(x0 + 1, y0 + 1, tw - 2, th - 2)
    }
  }

  return {
    map: finishTexture(colorCv, { srgb: true, repeat: [1, 1] }),
    bumpMap: finishTexture(bumpCv, { srgb: false, repeat: [1, 1] }),
    roughnessMap: finishTexture(roughCv, { srgb: false, repeat: [1, 1] })
  }
}

/** 走廊浅灰抛光石材地砖（含拼缝 + 微反光 roughnessMap） */
function createCorridorFloorTextures() {
  const size = 512
  const { cv: colorCv, ctx: c } = makeCanvas(size, size)
  const { cv: bumpCv, ctx: b } = makeCanvas(size, size)
  const { cv: roughCv, ctx: r } = makeCanvas(size, size)
  const rand = mulberry32(110102)

  c.fillStyle = '#d8d5ce'
  c.fillRect(0, 0, size, size)
  b.fillStyle = '#8a8a8a'
  b.fillRect(0, 0, size, size)
  r.fillStyle = '#5c5c5c' // 抛光石材低粗糙度，带自然微反光
  r.fillRect(0, 0, size, size)

  const tiles = 2
  const ts = size / tiles
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = tx * ts
      const y0 = ty * ts
      const v = Math.round((rand() - 0.5) * 8)
      c.fillStyle = `rgb(${219 + v}, ${216 + v}, ${210 + v})`
      c.fillRect(x0 + 2, y0 + 2, ts - 4, ts - 4)

      // 细微石材云纹
      for (let i = 0; i < 16; i++) {
        const sx = x0 + rand() * ts
        const sy = y0 + rand() * ts
        c.strokeStyle = `rgba(155,152,146,${0.08 + rand() * 0.1})`
        c.lineWidth = 1.5 + rand() * 4
        c.beginPath()
        c.moveTo(sx, sy)
        c.quadraticCurveTo(sx + (rand() - 0.5) * 90, sy + (rand() - 0.5) * 90, sx + (rand() - 0.5) * 140, sy + (rand() - 0.5) * 70)
        c.stroke()
      }
      // 柔和中心高光分布
      const rg = r.createRadialGradient(x0 + ts * 0.5, y0 + ts * 0.5, 10, x0 + ts * 0.5, y0 + ts * 0.5, ts * 0.65)
      rg.addColorStop(0, '#4a4a4a')
      rg.addColorStop(1, '#727272')
      r.fillStyle = rg
      r.fillRect(x0 + 4, y0 + 4, ts - 8, ts - 8)

      // 拼缝
      c.strokeStyle = '#aba69e'
      c.lineWidth = 3
      c.strokeRect(x0 + 1, y0 + 1, ts - 2, ts - 2)
      b.strokeStyle = '#262626'
      b.lineWidth = 4
      b.strokeRect(x0 + 1, y0 + 1, ts - 2, ts - 2)
      r.strokeStyle = '#d8d8d8'
      r.lineWidth = 5
      r.strokeRect(x0 + 1, y0 + 1, ts - 2, ts - 2)
    }
  }

  return {
    map: finishTexture(colorCv, { srgb: true, repeat: [1, 1] }),
    bumpMap: finishTexture(bumpCv, { srgb: false, repeat: [1, 1] }),
    roughnessMap: finishTexture(roughCv, { srgb: false, repeat: [1, 1] })
  }
}

/** 暖橡木护墙板 / 踢脚线 / 吸音格栅纹理 */
function createWarmWoodTextures() {
  const size = 512
  const { cv: colorCv, ctx: c } = makeCanvas(size, size)
  const { cv: bumpCv, ctx: b } = makeCanvas(size, size)
  const rand = mulberry32(110103)

  c.fillStyle = '#c19668'
  c.fillRect(0, 0, size, size)
  b.fillStyle = '#828282'
  b.fillRect(0, 0, size, size)

  // 竖向护墙板拼缝 + 木纹
  const planks = 6
  const pw = size / planks
  for (let p = 0; p < planks; p++) {
    const x0 = p * pw
    const tint = (rand() - 0.5) * 16
    c.fillStyle = `rgb(${Math.round(194 + tint)}, ${Math.round(150 + tint * 0.8)}, ${Math.round(104 + tint * 0.6)})`
    c.fillRect(x0, 0, pw, size)
    for (let i = 0; i < 42; i++) {
      const gx = x0 + rand() * pw
      c.strokeStyle = `rgba(110,70,35,${0.08 + rand() * 0.14})`
      c.lineWidth = 1 + rand() * 2.2
      c.beginPath()
      c.moveTo(gx, 0)
      c.bezierCurveTo(gx + (rand() - 0.5) * 6, size * 0.33, gx + (rand() - 0.5) * 6, size * 0.67, gx + (rand() - 0.5) * 4, size)
      c.stroke()
      b.strokeStyle = rand() > 0.5 ? 'rgba(155,155,155,0.28)' : 'rgba(95,95,95,0.28)'
      b.lineWidth = 1.5
      b.beginPath()
      b.moveTo(gx, 0)
      b.lineTo(gx, size)
      b.stroke()
    }
    // 企口缝
    c.fillStyle = 'rgba(72,44,22,0.42)'
    c.fillRect(x0, 0, 2.5, size)
    b.fillStyle = '#242424'
    b.fillRect(x0, 0, 3, size)
  }

  return {
    map: finishTexture(colorCv, { srgb: true, repeat: [1, 1] }),
    bumpMap: finishTexture(bumpCv, { srgb: false, repeat: [1, 1] })
  }
}

/** 教室上半段暖白建筑乳胶漆肌理 */
function createPlasterWallTextures() {
  const size = 512
  const { cv: colorCv, ctx: c } = makeCanvas(size, size)
  const { cv: bumpCv, ctx: b } = makeCanvas(size, size)
  const rand = mulberry32(110104)

  c.fillStyle = '#f3efe6'
  c.fillRect(0, 0, size, size)
  b.fillStyle = '#808080'
  b.fillRect(0, 0, size, size)

  for (let i = 0; i < 2200; i++) {
    const x = rand() * size
    const y = rand() * size
    const d = (rand() - 0.5) * 10
    c.fillStyle = `rgba(${235 + d},${230 + d},${218 + d},0.35)`
    c.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 4)
    const bv = Math.round(128 + d * 2.2)
    b.fillStyle = `rgb(${bv},${bv},${bv})`
    b.fillRect(x, y, 2, 2)
  }

  return {
    map: finishTexture(colorCv, { srgb: true, repeat: [1, 1] }),
    bumpMap: finishTexture(bumpCv, { srgb: false, repeat: [1, 1] })
  }
}

/** 1024×512 高清「CUHK(SZ) AIE1101 期末展示」投影大屏 */
function createProjectionScreenTexture() {
  const W = 1024
  const H = 512
  const { cv, ctx: x } = makeCanvas(W, H)

  // 明亮清爽的演示幻灯片底色
  const bg = x.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#fcfbfe')
  bg.addColorStop(0.55, '#f6f3fa')
  bg.addColorStop(1, '#ede8f5')
  x.fillStyle = bg
  x.fillRect(0, 0, W, H)

  // 港中深紫白配色页眉
  const hdr = x.createLinearGradient(0, 0, W, 0)
  hdr.addColorStop(0, '#4c1d6e')
  hdr.addColorStop(0.7, '#642c8a')
  hdr.addColorStop(1, '#7c3ea3')
  x.fillStyle = hdr
  x.fillRect(0, 0, W, 86)

  // 页眉金色饰条
  x.fillStyle = '#d4a648'
  x.fillRect(0, 86, W, 5)

  // 极简盾徽标志
  x.save()
  x.translate(46, 43)
  x.fillStyle = '#d4a648'
  x.beginPath()
  x.moveTo(0, -24)
  x.lineTo(20, -16)
  x.lineTo(17, 10)
  x.lineTo(0, 24)
  x.lineTo(-17, 10)
  x.lineTo(-20, -16)
  x.closePath()
  x.fill()
  x.fillStyle = '#4c1d6e'
  x.beginPath()
  x.moveTo(0, -17)
  x.lineTo(14, -11)
  x.lineTo(12, 7)
  x.lineTo(0, 17)
  x.lineTo(-12, 7)
  x.lineTo(-14, -11)
  x.closePath()
  x.fill()
  x.fillStyle = '#f8e6b8'
  x.font = '700 13px "Helvetica Neue", Arial, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('CUHK', 0, 0)
  x.restore()

  // 页眉文字
  x.fillStyle = '#ffffff'
  x.textAlign = 'left'
  x.textBaseline = 'alphabetic'
  x.font = '700 28px "Microsoft YaHei", "PingFang SC", sans-serif'
  x.fillText('CUHK(SZ)  AIE1101 期末展示', 84, 46)
  x.fillStyle = 'rgba(244,234,255,0.88)'
  x.font = '500 16px "Helvetica Neue", Arial, sans-serif'
  x.fillText('THE CHINESE UNIVERSITY OF HONG KONG, SHENZHEN  |  SCHOOL OF AI & DATA', 84, 72)

  // 右上角标签徽章
  x.fillStyle = 'rgba(255,255,255,0.16)'
  x.fillRect(W - 196, 20, 168, 44)
  x.strokeStyle = 'rgba(212,166,72,0.85)'
  x.lineWidth = 2
  x.strokeRect(W - 196, 20, 168, 44)
  x.fillStyle = '#f9e7b5'
  x.font = '700 17px "Helvetica Neue", Arial, sans-serif'
  x.textAlign = 'center'
  x.fillText('FINAL DEMO 2026', W - 112, 48)

  // 主标题区
  x.textAlign = 'left'
  x.fillStyle = '#2d1842'
  x.font = '800 44px "Helvetica Neue", "Microsoft YaHei", sans-serif'
  x.fillText('AIE1101 Campus Sandbox', 46, 152)
  x.fillStyle = '#6c5882'
  x.font = '500 19px "Microsoft YaHei", "PingFang SC", sans-serif'
  x.fillText('Three.js r169 · 原生 ESM · 纯离线可交互下园校园沙盒', 48, 184)

  // 左侧卡片：42.25° 轴网示意图
  const cx0 = 44
  const cy0 = 204
  const cw = 456
  const ch = 252
  x.fillStyle = '#ffffff'
  x.fillRect(cx0, cy0, cw, ch)
  x.strokeStyle = '#d8cde6'
  x.lineWidth = 2
  x.strokeRect(cx0, cy0, cw, ch)

  x.fillStyle = '#5b2c6f'
  x.font = '700 17px "Microsoft YaHei", sans-serif'
  x.fillText('下园核心区 42.25° 轴网示意图', cx0 + 18, cy0 + 30)
  x.fillStyle = '#8b7a9e'
  x.font = '600 13px "Consolas", monospace'
  x.fillText('u_NE = (+0.6724, -0.7402)', cx0 + 258, cy0 + 30)

  // 轴网绘图视窗
  x.save()
  x.beginPath()
  x.rect(cx0 + 16, cy0 + 44, cw - 32, ch - 60)
  x.clip()
  x.fillStyle = '#f6f8f4'
  x.fillRect(cx0 + 16, cy0 + 44, cw - 32, ch - 60)

  // 淡背景正交网格
  x.strokeStyle = 'rgba(120,130,150,0.14)'
  x.lineWidth = 1
  for (let gx = cx0 + 16; gx < cx0 + cw; gx += 28) {
    x.beginPath(); x.moveTo(gx, cy0 + 44); x.lineTo(gx, cy0 + ch - 16); x.stroke()
  }
  for (let gy = cy0 + 44; gy < cy0 + ch; gy += 28) {
    x.beginPath(); x.moveTo(cx0 + 16, gy); x.lineTo(cx0 + cw - 16, gy); x.stroke()
  }

  // 旋转 42.25° 绘制百万大道 + 图书馆 + 教学楼 B/C/D + 国旗走廊
  const midX = cx0 + cw * 0.52
  const midY = cy0 + 148
  x.save()
  x.translate(midX, midY)
  x.rotate((-42.25 * Math.PI) / 180)

  // 百万大道草坪与铺装
  x.fillStyle = '#d6ded0'
  x.fillRect(-145, -34, 290, 68)
  x.fillStyle = '#7ea86e'
  x.fillRect(-130, -15, 260, 30)
  // 2026 标志点
  x.fillStyle = '#c94366'
  x.fillRect(102, -9, 14, 18)

  // 教学楼 B / C / D（南东侧）
  x.fillStyle = '#6f428f'
  x.fillRect(38, 42, 66, 26)
  x.fillStyle = '#8b68a8'
  x.fillRect(-38, 42, 64, 26)
  x.fillRect(-114, 42, 64, 26)

  // 大学图书馆（西北侧 + 45° 斜入口）
  x.fillStyle = '#3f6e8c'
  x.fillRect(-18, -74, 88, 32)
  x.fillStyle = '#d4a648'
  x.fillRect(18, -46, 24, 10)

  // 水池 + 国旗走廊
  x.fillStyle = '#6db5cf'
  x.fillRect(-118, -68, 72, 24)
  x.strokeStyle = '#b45a3e'
  x.lineWidth = 4
  x.beginPath(); x.moveTo(-124, -40); x.lineTo(-50, -40); x.stroke()

  // 主轴虚线与箭头
  x.strokeStyle = '#5b2c6f'
  x.lineWidth = 2
  x.setLineDash([6, 4])
  x.beginPath(); x.moveTo(-160, 0); x.lineTo(155, 0); x.stroke()
  x.setLineDash([])
  x.fillStyle = '#5b2c6f'
  x.beginPath(); x.moveTo(160, 0); x.lineTo(148, -6); x.lineTo(148, 6); x.closePath(); x.fill()

  x.restore()

  // 轴网标注文字（水平可读）
  x.fillStyle = '#332044'
  x.font = '700 13px "Microsoft YaHei", sans-serif'
  x.fillText('Library 45°', cx0 + 185, cy0 + 74)
  x.fillText('Teaching B', cx0 + 308, cy0 + 166)
  x.fillText('TC / TD', cx0 + 210, cy0 + 220)
  x.fillText('Million Ave', cx0 + 150, cy0 + 150)
  x.fillStyle = '#5b2c6f'
  x.font = '700 14px "Helvetica Neue", Arial, sans-serif'
  x.fillText('42.25° NE-SW', cx0 + 28, cy0 + 226)
  x.restore()

  // 右侧卡片：课程核心要点
  const rx0 = 520
  const rw = 460
  x.fillStyle = '#ffffff'
  x.fillRect(rx0, cy0, rw, ch)
  x.strokeStyle = '#d8cde6'
  x.lineWidth = 2
  x.strokeRect(rx0, cy0, rw, ch)

  x.fillStyle = '#5b2c6f'
  x.font = '700 18px "Microsoft YaHei", sans-serif'
  x.fillText('系统架构与展示要点 · Key Highlights', rx0 + 20, cy0 + 32)

  const bullets = [
    ['01', '精准校园轴网', 'OSM 数据驱动 42.25° 百万大道与核心地标'],
    ['02', '教学楼 B 室内空间', '独立长走廊 + 8 间主题教室 + 01 演示主教室'],
    ['03', '零外链离线材质', '程序化 CanvasTexture + 法线凹凸 + 合批渲染'],
    ['04', '3D 角色与彩蛋互动', 'AI 同学对话 / 点名问答 / 走路不看手机彩蛋']
  ]
  bullets.forEach(([num, title, desc], idx) => {
    const by = cy0 + 56 + idx * 48
    x.fillStyle = idx % 2 === 0 ? '#5b2c6f' : '#854aa6'
    x.fillRect(rx0 + 20, by, 34, 28)
    x.fillStyle = '#ffffff'
    x.font = '700 15px "Helvetica Neue", Arial, sans-serif'
    x.textAlign = 'center'
    x.fillText(num, rx0 + 37, by + 20)
    x.textAlign = 'left'
    x.fillStyle = '#261838'
    x.font = '700 17px "Microsoft YaHei", sans-serif'
    x.fillText(title, rx0 + 66, by + 13)
    x.fillStyle = '#625673'
    x.font = '400 14px "Microsoft YaHei", sans-serif'
    x.fillText(desc, rx0 + 66, by + 32)
  })

  // 页脚信息条
  x.fillStyle = '#ece5f4'
  x.fillRect(0, H - 36, W, 36)
  x.fillStyle = '#5b2c6f'
  x.font = '600 14px "Helvetica Neue", "Microsoft YaHei", sans-serif'
  x.fillText('Teaching B · Room 01 Homeroom   |   Interactive 3D Campus Sandbox', 46, H - 13)
  x.textAlign = 'right'
  x.fillStyle = '#7d6994'
  x.fillText('Press E to Talk · WASD to Explore', W - 46, H - 13)

  return finishTexture(cv, { srgb: true })
}

/** 1024×512 两侧深绿黑板（左半：数学公式与坐标推导；右半：课程通知与粉笔涂鸦） */
function createChalkboardAtlasTexture() {
  const W = 1024
  const H = 512
  const { cv, ctx: x } = makeCanvas(W, H)
  const rand = mulberry32(110105)

  // 深墨绿黑板底色
  const bg = x.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#1f382d')
  bg.addColorStop(0.5, '#244134')
  bg.addColorStop(1, '#1b3127')
  x.fillStyle = bg
  x.fillRect(0, 0, W, H)

  // 粉笔擦痕与粉尘质感
  for (let i = 0; i < 65; i++) {
    const cx = rand() * W
    const cy = rand() * H
    const gr = x.createRadialGradient(cx, cy, 4, cx, cy, 35 + rand() * 55)
    gr.addColorStop(0, `rgba(230,240,232,${0.025 + rand() * 0.035})`)
    gr.addColorStop(1, 'rgba(230,240,232,0)')
    x.fillStyle = gr
    x.fillRect(cx - 90, cy - 90, 180, 180)
  }
  for (let i = 0; i < 1200; i++) {
    x.fillStyle = `rgba(245,248,242,${rand() * 0.08})`
    x.fillRect(rand() * W, rand() * H, 1.8, 1.8)
  }

  // 左右分隔暗线（仅在图集接缝处）
  x.fillStyle = '#15251e'
  x.fillRect(W / 2 - 2, 0, 4, H)

  // ---- 左黑板（0..512）：粉笔公式 + 向量草图 ----
  x.fillStyle = 'rgba(248,245,232,0.92)'
  x.font = '700 32px "Microsoft YaHei", sans-serif'
  x.fillText('3D 坐标变换 & 轴网公式', 34, 62)
  x.strokeStyle = 'rgba(248,245,232,0.55)'
  x.lineWidth = 2.2
  x.beginPath(); x.moveTo(32, 78); x.lineTo(468, 78); x.stroke()

  x.font = '500 24px "Consolas", "Courier New", monospace'
  x.fillStyle = 'rgba(255,244,195,0.92)'
  x.fillText("x' = x·cos(θ) + z·sin(θ)", 36, 130)
  x.fillText("z' = -x·sin(θ) + z·cos(θ)", 36, 168)

  x.fillStyle = 'rgba(235,245,238,0.88)'
  x.font = '500 22px "Consolas", monospace'
  x.fillText('θ = 42.25°   u_NE = (0.672, -0.740)', 36, 220)
  x.fillText('n_NW = (-0.740, -0.672) ⊥ Ave', 36, 256)

  // 粉笔手绘坐标草图
  x.strokeStyle = 'rgba(240,248,242,0.75)'
  x.lineWidth = 2.5
  x.beginPath()
  x.moveTo(64, 415); x.lineTo(220, 415) // X
  x.moveTo(64, 415); x.lineTo(64, 300)  // Y
  x.stroke()
  x.strokeStyle = 'rgba(255,212,120,0.88)'
  x.beginPath()
  x.moveTo(64, 415); x.lineTo(185, 315) // 42.25°
  x.stroke()
  x.beginPath()
  x.arc(64, 415, 42, -0.74, 0)
  x.stroke()
  x.fillStyle = 'rgba(255,212,120,0.92)'
  x.font = '600 18px "Helvetica Neue", Arial, sans-serif'
  x.fillText('42.25°', 112, 402)
  x.fillStyle = 'rgba(175,232,210,0.9)'
  x.font = '600 21px "Consolas", monospace'
  x.fillText('Batching:', 264, 340)
  x.fillText('Draw Calls ≤ 16', 264, 376)
  x.fillText('PointLight +0 ✓', 264, 412)

  // ---- 右黑板（512..1024）：课程通知 + 趣味涂鸦 ----
  const rx = 548
  x.fillStyle = 'rgba(255,222,135,0.95)'
  x.font = '700 32px "Microsoft YaHei", sans-serif'
  x.fillText('课程通知 · Course Notice', rx, 62)
  x.strokeStyle = 'rgba(255,222,135,0.5)'
  x.lineWidth = 2.2
  x.beginPath(); x.moveTo(rx, 78); x.lineTo(988, 78); x.stroke()

  const notes = [
    '• 期末展示地点：Teaching B 01 班',
    '• 按 [E] 与前排 3 位同学聊天互动',
    '• 出门沿走廊可参观 02–08 主题教室',
    '• 提醒：校园步行请勿低头看手机！',
    '• Office Hour: Thu 14:00 - 16:00'
  ]
  x.fillStyle = 'rgba(244,246,240,0.9)'
  x.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif'
  notes.forEach((line, i) => {
    x.fillText(line, rx, 134 + i * 50)
  })

  // 粉笔简笔小太阳与星星涂鸦
  x.strokeStyle = 'rgba(255,200,130,0.78)'
  x.lineWidth = 2.4
  x.beginPath(); x.arc(918, 418, 26, 0, Math.PI * 2); x.stroke()
  x.beginPath(); x.arc(909, 412, 3, 0, Math.PI * 2); x.fill()
  x.beginPath(); x.arc(927, 412, 3, 0, Math.PI * 2); x.fill()
  x.beginPath(); x.arc(918, 420, 11, 0.2, Math.PI - 0.2); x.stroke()

  x.fillStyle = 'rgba(182,226,255,0.88)'
  x.font = '700 22px "Helvetica Neue", Arial, sans-serif'
  x.fillText('Good Luck on Finals! ★', rx, 430)

  return finishTexture(cv, { srgb: true })
}

/** 1024×512 校园窗景贴图（晴朗蓝天白云 + 深圳校园郁郁葱葱绿树 + 远景教学楼剪影 + 自然天光渐变） */
function createCampusWindowViewTexture() {
  const W = 1024
  const H = 512
  const { cv, ctx: x } = makeCanvas(W, H)
  const rand = mulberry32(110106)

  // 明亮通透的晴空渐变
  const sky = x.createLinearGradient(0, 0, 0, H * 0.72)
  sky.addColorStop(0, '#5ea8e6')
  sky.addColorStop(0.45, '#96cdf2')
  sky.addColorStop(0.85, '#d5ecfa')
  sky.addColorStop(1, '#eef5ea')
  x.fillStyle = sky
  x.fillRect(0, 0, W, H)

  // 柔和太阳光晕（打破密闭灰盒感）
  const sun = x.createRadialGradient(W * 0.24, H * 0.22, 12, W * 0.24, H * 0.22, 230)
  sun.addColorStop(0, 'rgba(255,252,235,0.88)')
  sun.addColorStop(0.4, 'rgba(255,248,220,0.34)')
  sun.addColorStop(1, 'rgba(255,248,220,0)')
  x.fillStyle = sun
  x.fillRect(0, 0, W, H)

  // 蓬松白云
  const drawCloud = (cx, cy, sx, sy) => {
    x.fillStyle = 'rgba(255,255,255,0.78)'
    for (let i = -2; i <= 2; i++) {
      const r = (1 - Math.abs(i) * 0.18) * sy
      x.beginPath()
      x.ellipse(cx + i * sx * 0.34, cy + Math.abs(i) * 5, sx * 0.32, r, 0, 0, Math.PI * 2)
      x.fill()
    }
  }
  drawCloud(210, 108, 120, 34)
  drawCloud(610, 88, 150, 38)
  drawCloud(885, 134, 105, 28)

  // 远景龙岗青山剪影
  x.fillStyle = '#9bbba8'
  x.beginPath()
  x.moveTo(0, 340)
  x.quadraticCurveTo(180, 268, 370, 316)
  x.quadraticCurveTo(610, 256, 820, 304)
  x.quadraticCurveTo(940, 276, W, 310)
  x.lineTo(W, H)
  x.lineTo(0, H)
  x.closePath()
  x.fill()

  // 远景校园现代教学楼立面剪影（米白墙 + 淡紫灰窗带）
  const bldgs = [
    [60, 278, 170, 120],
    [340, 266, 220, 134],
    [710, 274, 210, 124]
  ]
  for (const [bx, by, bw, bh] of bldgs) {
    x.fillStyle = '#e5e0d5'
    x.fillRect(bx, by, bw, bh)
    x.fillStyle = '#8b99a8'
    for (let row = 0; row < 4; row++) {
      x.fillRect(bx + 12, by + 14 + row * 22, bw - 24, 11)
    }
    x.fillStyle = '#6c4b7d'
    x.fillRect(bx, by, bw, 6)
  }

  // 中景与近景层次丰富的校园绿树冠
  const layers = [
    { yBase: 365, count: 16, rMin: 44, rMax: 76, colors: ['#4a8347', '#589352', '#3f7640'] },
    { yBase: 418, count: 20, rMin: 48, rMax: 84, colors: ['#3b753b', '#4d8e46', '#65a454', '#2f6333'] },
    { yBase: 472, count: 22, rMin: 42, rMax: 72, colors: ['#2e5f31', '#3f7b3e', '#56974a'] }
  ]
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      const tx = (i / (layer.count - 1)) * W + (rand() - 0.5) * 48
      const ty = layer.yBase + (rand() - 0.5) * 30
      const rad = layer.rMin + rand() * (layer.rMax - layer.rMin)
      x.fillStyle = layer.colors[Math.floor(rand() * layer.colors.length)]
      x.beginPath()
      x.arc(tx, ty, rad, 0, Math.PI * 2)
      x.fill()
      // 树冠受光高光叶簇
      x.fillStyle = 'rgba(182,226,125,0.22)'
      x.beginPath()
      x.arc(tx - rad * 0.22, ty - rad * 0.26, rad * 0.52, 0, Math.PI * 2)
      x.fill()
    }
  }

  // 极轻微玻璃斜向反光带
  const gloss = x.createLinearGradient(0, 0, W, H)
  gloss.addColorStop(0.18, 'rgba(255,255,255,0)')
  gloss.addColorStop(0.28, 'rgba(255,255,255,0.16)')
  gloss.addColorStop(0.35, 'rgba(255,255,255,0)')
  gloss.addColorStop(0.68, 'rgba(255,255,255,0)')
  gloss.addColorStop(0.75, 'rgba(255,255,255,0.12)')
  gloss.addColorStop(0.82, 'rgba(255,255,255,0)')
  x.fillStyle = gloss
  x.fillRect(0, 0, W, H)

  return finishTexture(cv, { srgb: true })
}

/** 半透百叶帘水平叶片纹理 */
function createVenetianBlindsTexture() {
  const W = 256
  const H = 256
  const { cv, ctx: x } = makeCanvas(W, H)

  x.clearRect(0, 0, W, H)
  const slats = 18
  const step = H / slats
  for (let i = 0; i < slats; i++) {
    const y0 = i * step
    const g = x.createLinearGradient(0, y0, 0, y0 + step * 0.72)
    g.addColorStop(0, 'rgba(248,245,238,0.92)')
    g.addColorStop(0.6, 'rgba(232,227,216,0.88)')
    g.addColorStop(1, 'rgba(188,182,172,0.82)')
    x.fillStyle = g
    x.fillRect(0, y0 + 1, W, step * 0.68)
  }
  // 两条细竖拉绳
  x.fillStyle = 'rgba(165,160,152,0.72)'
  x.fillRect(W * 0.22, 0, 3, H)
  x.fillRect(W * 0.78, 0, 3, H)

  return finishTexture(cv, { srgb: true })
}

/** 512×512 圆形教室挂钟表盘 */
function createClockFaceTexture() {
  const S = 512
  const cx = S / 2
  const cy = S / 2
  const { cv, ctx: x } = makeCanvas(S, S)

  x.fillStyle = '#faf8f2'
  x.fillRect(0, 0, S, S)

  // 外圈轻微阴影
  const rg = x.createRadialGradient(cx, cy, S * 0.38, cx, cy, S * 0.5)
  rg.addColorStop(0, '#fcfbf7')
  rg.addColorStop(0.92, '#ece7dc')
  rg.addColorStop(1, '#cfc8bc')
  x.fillStyle = rg
  x.beginPath(); x.arc(cx, cy, S * 0.49, 0, Math.PI * 2); x.fill()

  // 刻度
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI / 2
    const major = i % 5 === 0
    const r0 = major ? S * 0.39 : S * 0.425
    const r1 = S * 0.455
    x.strokeStyle = major ? '#262b33' : '#7c828c'
    x.lineWidth = major ? 6 : 2.5
    x.beginPath()
    x.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
    x.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1)
    x.stroke()
  }

  // 数字 1..12
  x.fillStyle = '#232830'
  x.font = '700 38px "Helvetica Neue", Arial, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  for (let n = 1; n <= 12; n++) {
    const ang = (n / 12) * Math.PI * 2 - Math.PI / 2
    x.fillText(String(n), cx + Math.cos(ang) * S * 0.32, cy + Math.sin(ang) * S * 0.32)
  }

  // CUHK(SZ) 标识
  x.fillStyle = '#643284'
  x.font = '700 18px "Helvetica Neue", Arial, sans-serif'
  x.fillText('CUHK(SZ)', cx, cy - 66)

  // 10:10 时针 / 分针 / 紫色秒针
  const drawHand = (angRad, len, width, color) => {
    x.strokeStyle = color
    x.lineWidth = width
    x.lineCap = 'round'
    x.beginPath()
    x.moveTo(cx - Math.cos(angRad) * 18, cy - Math.sin(angRad) * 18)
    x.lineTo(cx + Math.cos(angRad) * len, cy + Math.sin(angRad) * len)
    x.stroke()
  }
  drawHand(((10 + 10 / 60) / 12) * Math.PI * 2 - Math.PI / 2, S * 0.22, 12, '#1e232a')
  drawHand((10 / 60) * Math.PI * 2 - Math.PI / 2, S * 0.33, 8, '#282e38')
  drawHand((36 / 60) * Math.PI * 2 - Math.PI / 2, S * 0.36, 3.5, '#7a359c')

  x.fillStyle = '#5b2c6f'
  x.beginPath(); x.arc(cx, cy, 12, 0, Math.PI * 2); x.fill()

  return finishTexture(cv, { srgb: true })
}

/** 1024×1024 走廊北墙 4 幅港中深校园主题海报图集（2×2 布局，合批 1 Draw Call） */
function createCorridorPostersAtlas() {
  const S = 1024
  const Q = 512
  const { cv, ctx: x } = makeCanvas(S, S)

  x.fillStyle = '#f2efe9'
  x.fillRect(0, 0, S, S)

  // --- [0, 0] 左上：AIE1101 Exhibition ---
  {
    const ox = 0, oy = 0
    const g = x.createLinearGradient(ox, oy, ox + Q, oy + Q)
    g.addColorStop(0, '#3e185b')
    g.addColorStop(0.55, '#5f2a84')
    g.addColorStop(1, '#26143a')
    x.fillStyle = g
    x.fillRect(ox, oy, Q, Q)

    // 几何建筑斜线装饰（42.25° 主题呼应）
    x.strokeStyle = 'rgba(218,174,82,0.28)'
    x.lineWidth = 3
    for (let i = -3; i <= 6; i++) {
      x.beginPath()
      x.moveTo(ox + i * 75, oy)
      x.lineTo(ox + i * 75 + 240, oy + Q)
      x.stroke()
    }
    x.fillStyle = '#e5b95c'
    x.fillRect(ox + 38, oy + 42, 118, 8)
    x.fillStyle = '#f8e6b8'
    x.font = '700 20px "Helvetica Neue", Arial, sans-serif'
    x.fillText('CUHK(SZ) · TEACHING B', ox + 38, oy + 86)

    x.fillStyle = '#ffffff'
    x.font = '800 58px "Helvetica Neue", Arial, sans-serif'
    x.fillText('AIE1101', ox + 38, oy + 178)
    x.font = '700 44px "Helvetica Neue", Arial, sans-serif'
    x.fillStyle = '#f0cb72'
    x.fillText('EXHIBITION', ox + 38, oy + 234)

    x.fillStyle = 'rgba(255,255,255,0.9)'
    x.font = '600 26px "Microsoft YaHei", sans-serif'
    x.fillText('校园 3D 沙盒期末作品展', ox + 38, oy + 296)

    x.fillStyle = 'rgba(255,255,255,0.14)'
    x.fillRect(ox + 38, oy + 338, 436, 124)
    x.strokeStyle = 'rgba(240,203,114,0.6)'
    x.lineWidth = 2
    x.strokeRect(ox + 38, oy + 338, 436, 124)
    x.fillStyle = '#f5eefc'
    x.font = '500 20px "Microsoft YaHei", sans-serif'
    x.fillText('主展室：Room 01 Homeroom', ox + 58, oy + 380)
    x.fillText('主题室：Room 02 – Room 08 全天开放', ox + 58, oy + 414)
    x.fillStyle = '#f0cb72'
    x.font = '600 18px "Helvetica Neue", Arial, sans-serif'
    x.fillText('SPRING 2026  ·  INTERACTIVE THREE.JS', ox + 58, oy + 446)
  }

  // --- [512, 0] 右上：学术界对话 ---
  {
    const ox = Q, oy = 0
    x.fillStyle = '#f7f4ec'
    x.fillRect(ox, oy, Q, Q)

    x.fillStyle = '#1b3556'
    x.fillRect(ox, oy, Q, 198)
    x.fillStyle = '#c89b3c'
    x.fillRect(ox, oy + 198, Q, 8)

    x.fillStyle = '#e8cf90'
    x.font = '600 19px "Helvetica Neue", Arial, sans-serif'
    x.fillText('CUHK(SZ) DISTINGUISHED LECTURE SERIES', ox + 36, oy + 58)
    x.fillStyle = '#ffffff'
    x.font = '700 54px "Microsoft YaHei", "PingFang SC", sans-serif'
    x.fillText('学术界对话', ox + 36, oy + 132)
    x.fillStyle = 'rgba(232,240,252,0.88)'
    x.font = '500 23px "Helvetica Neue", Arial, sans-serif'
    x.fillText('Academic Dialogue · AI & Spatial Computing', ox + 36, oy + 174)

    // 圆形装饰徽章
    x.strokeStyle = 'rgba(27,53,86,0.16)'
    x.lineWidth = 4
    x.beginPath(); x.arc(ox + 422, oy + 356, 72, 0, Math.PI * 2); x.stroke()
    x.beginPath(); x.arc(ox + 422, oy + 356, 52, 0, Math.PI * 2); x.stroke()

    x.fillStyle = '#1d324d'
    x.font = '700 24px "Microsoft YaHei", sans-serif'
    x.fillText('本期主题：', ox + 38, oy + 260)
    x.fillStyle = '#334966'
    x.font = '500 22px "Microsoft YaHei", sans-serif'
    x.fillText('从数字孪生到交互式校园空间', ox + 38, oy + 298)
    x.fillText('时间：周四 16:00 - 17:30', ox + 38, oy + 356)
    x.fillText('地点：教学楼 B · 08 会议室', ox + 38, oy + 394)
    x.fillStyle = '#8b6826'
    x.font = '700 19px "Microsoft YaHei", sans-serif'
    x.fillText('欢迎全校师生凭校园卡参与交流', ox + 38, oy + 458)
  }

  // --- [0, 512] 左下：走路不看手机提示 ---
  {
    const ox = 0, oy = Q
    x.fillStyle = '#fdf8ec'
    x.fillRect(ox, oy, Q, Q)

    // 温暖醒目的顶部警示色带
    x.fillStyle = '#c85a2b'
    x.fillRect(ox, oy, Q, 114)
    x.fillStyle = '#ffffff'
    x.font = '800 40px "Microsoft YaHei", sans-serif'
    x.textAlign = 'center'
    x.fillText('校园安全温馨提示', ox + Q / 2, oy + 72)

    // 居中警示图标：手机 + 斜杠禁止圆圈
    const icx = ox + Q / 2
    const icy = oy + 234
    x.fillStyle = '#2d3744'
    x.fillRect(icx - 32, icy - 56, 64, 112)
    x.fillStyle = '#89bce0'
    x.fillRect(icx - 24, icy - 42, 48, 80)
    x.strokeStyle = '#c83b2b'
    x.lineWidth = 14
    x.beginPath(); x.arc(icx, icy, 74, 0, Math.PI * 2); x.stroke()
    x.beginPath()
    x.moveTo(icx - 52, icy - 52)
    x.lineTo(icx + 52, icy + 52)
    x.stroke()

    x.fillStyle = '#242930'
    x.font = '800 46px "Microsoft YaHei", sans-serif'
    x.fillText('走路不看手机', ox + Q / 2, oy + 378)
    x.fillStyle = '#735842'
    x.font = '700 22px "Helvetica Neue", Arial, sans-serif'
    x.fillText('EYES UP · ENJOY THE CAMPUS', ox + Q / 2, oy + 418)
    x.fillStyle = '#8c7a64'
    x.font = '500 18px "Microsoft YaHei", sans-serif'
    x.fillText('抬起头，看看百万大道的阳光与绿树', ox + Q / 2, oy + 462)
    x.textAlign = 'left'
  }

  // --- [512, 512] 右下：社团招新 ---
  {
    const ox = Q, oy = Q
    const g = x.createLinearGradient(ox, oy, ox, oy + Q)
    g.addColorStop(0, '#146b73')
    g.addColorStop(1, '#1c445c')
    x.fillStyle = g
    x.fillRect(ox, oy, Q, Q)

    // 彩色纸条公告板风格
    x.fillStyle = '#ffcf56'
    x.fillRect(ox + 34, oy + 36, 444, 88)
    x.fillStyle = '#18374a'
    x.font = '800 44px "Microsoft YaHei", sans-serif'
    x.textAlign = 'center'
    x.fillText('百团大战 · 社团招新', ox + Q / 2, oy + 95)

    x.fillStyle = '#d9f5f5'
    x.font = '700 20px "Helvetica Neue", Arial, sans-serif'
    x.fillText('CUHK(SZ) STUDENT CLUB FAIR 2026', ox + Q / 2, oy + 162)
    x.textAlign = 'left'

    const cards = [
      { x: 40, y: 192, bg: '#fff5dc', tag: '#d95d39', t: '计算机图形学社', s: 'WebGL / Shader / 游戏开发' },
      { x: 266, y: 192, bg: '#e8f7ee', tag: '#2b8a5a', t: '国风器乐与合唱团', s: 'Room 06 音乐室每周排练' },
      { x: 40, y: 336, bg: '#f3ebfa', tag: '#6c3483', t: '建筑与视觉艺术社', s: 'Room 07 美术室写生沙龙' },
      { x: 266, y: 336, bg: '#e8f2fc', tag: '#2c6aa0', t: 'AI 创新实验室', s: 'Room 03 社团活动室报名' }
    ]
    for (const c of cards) {
      x.fillStyle = c.bg
      x.fillRect(ox + c.x, oy + c.y, 206, 122)
      x.fillStyle = c.tag
      x.fillRect(ox + c.x, oy + c.y, 206, 10)
      x.fillStyle = '#1d2731'
      x.font = '700 21px "Microsoft YaHei", sans-serif'
      x.fillText(c.t, ox + c.x + 14, oy + c.y + 52)
      x.fillStyle = '#4e5d6b'
      x.font = '400 16px "Microsoft YaHei", sans-serif'
      x.fillText(c.s, ox + c.x + 14, oy + c.y + 90)
    }
  }

  return finishTexture(cv, { srgb: true })
}

/* ==================== 几何构建与合批辅助 ==================== */

function makeBox(w, h, d, x, y, z, rotY = 0, rotX = 0, rotZ = 0, uvTile = null) {
  const g = new THREE.BoxGeometry(w, h, d)
  if (uvTile) {
    const uv = g.attributes.uv
    // 简化按主尺度的等比平铺，保证木纹/墙面不拉伸
    const sx = Math.max(w, d) / uvTile
    const sy = h / uvTile
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy)
    }
  }
  if (rotX) g.rotateX(rotX)
  if (rotY) g.rotateY(rotY)
  if (rotZ) g.rotateZ(rotZ)
  g.translate(x, y, z)
  return g
}

function makePlane(w, h, x, y, z, { rotX = 0, rotY = 0, uvRect = null, uvRepeat = null } = {}) {
  const g = new THREE.PlaneGeometry(w, h)
  const uv = g.attributes.uv
  if (uvRect) {
    const [u0, v0, u1, v1] = uvRect
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i)
      const v = uv.getY(i)
      uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0))
    }
  } else if (uvRepeat) {
    const [ru, rv] = uvRepeat
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv)
    }
  }
  if (rotX) g.rotateX(rotX)
  if (rotY) g.rotateY(rotY)
  g.translate(x, y, z)
  return g
}

function makeCylinder(rt, rb, h, segs, x, y, z, { rotX = 0, rotY = 0, rotZ = 0 } = {}) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs)
  if (rotX) g.rotateX(rotX)
  if (rotY) g.rotateY(rotY)
  if (rotZ) g.rotateZ(rotZ)
  g.translate(x, y, z)
  return g
}

/** 为几何体写入顶点色（用于把多色低模小道具压进 1 个 Draw Call） */
function tintGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo
  if (!g.attributes.normal) g.computeVertexNormals()
  if (!g.attributes.uv) {
    const n = g.attributes.position.count
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
      g.deleteAttribute(key)
    }
  }
  const c = new THREE.Color(hex)
  const count = g.attributes.position.count
  const arr = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r
    arr[i * 3 + 1] = c.g
    arr[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return g
}

function mergeGeosLocal(geos, material, { name = '', castShadow = true, receiveShadow = true, keepColor = false } = {}) {
  const clean = []
  for (const raw of geos) {
    if (!raw) continue
    const g = raw.index ? raw.toNonIndexed() : raw.clone()
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) {
      const n = g.attributes.position.count
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    }
    for (const key of Object.keys(g.attributes)) {
      if (key === 'position' || key === 'normal' || key === 'uv') continue
      if (keepColor && key === 'color') continue
      g.deleteAttribute(key)
    }
    clean.push(g)
  }
  if (!clean.length) return null
  const merged = mergeGeometries(clean, false)
  for (const g of clean) g.dispose()
  if (!merged) return null
  const mesh = new THREE.Mesh(merged, material)
  mesh.name = name
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  return mesh
}

function parseShellSize(shell) {
  const m = typeof shell === 'string' && /^room_([\d.]+)x([\d.]+)x([\d.]+)$/.exec(shell)
  if (!m) return { w: 10, d: 8, h: 4 }
  return { w: +m[1], d: +m[2], h: +m[3] }
}

function toVec3(val, fallback) {
  if (!val) return { ...fallback }
  if (Array.isArray(val)) return { x: val[0] ?? fallback.x, y: val[1] ?? fallback.y, z: val[2] ?? fallback.z }
  return { x: val.x ?? fallback.x, y: val.y ?? fallback.y, z: val.z ?? fallback.z }
}

function toDim(val, fallback) {
  if (!val) return { ...fallback }
  if (Array.isArray(val)) return { w: val[0] ?? fallback.w, d: val[1] ?? fallback.d, h: val[2] ?? fallback.h }
  return { w: val.w ?? fallback.w, d: val.d ?? fallback.d, h: val.h ?? fallback.h }
}

/* ==================== 主入口 ==================== */

/**
 * 教学楼 B 室内（01–08 教室 + 独立室内走廊）高精合批装修
 *
 * @param {THREE.Scene} scene
 * @param {{ roomDefs?: Array, corridorOrigin?: Object|Array, corridorDim?: Object|Array, layout?: Object }} params
 * @returns {{ group: THREE.Group }}
 */
export function dressTeachingBInterior(scene, { roomDefs = [], corridorOrigin, corridorDim, layout } = {}) {
  const group = new THREE.Group()
  group.name = 'teaching_b_interior_dress'

  const mergeStd = (geos, mat, opts) => {
    if (!geos.length) return null
    if (layout && typeof layout.mergeMaterialGeos === 'function') {
      return layout.mergeMaterialGeos(geos, mat, opts)
    }
    return mergeGeosLocal(geos, mat, opts)
  }

  // ---- 14 套材质（严格控制总 Draw Call <= 16）----
  const classFloorTex = createClassroomFloorTextures()
  const corrFloorTex = createCorridorFloorTextures()
  const woodTex = createWarmWoodTextures()
  const plasterTex = createPlasterWallTextures()
  const screenTex = createProjectionScreenTexture()
  const chalkTex = createChalkboardAtlasTexture()
  const windowTex = createCampusWindowViewTexture()
  const blindsTex = createVenetianBlindsTexture()
  const clockTex = createClockFaceTexture()
  const postersTex = createCorridorPostersAtlas()

  const MAT = {
    classFloor: new THREE.MeshStandardMaterial({
      map: classFloorTex.map,
      bumpMap: classFloorTex.bumpMap,
      bumpScale: 0.014,
      roughnessMap: classFloorTex.roughnessMap,
      roughness: 0.72,
      metalness: 0.04
    }),
    corrFloor: new THREE.MeshStandardMaterial({
      map: corrFloorTex.map,
      bumpMap: corrFloorTex.bumpMap,
      bumpScale: 0.01,
      roughnessMap: corrFloorTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.08
    }),
    wood: new THREE.MeshStandardMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.012,
      roughness: 0.74,
      metalness: 0.03
    }),
    plaster: new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.9,
      metalness: 0.0
    }),
    aluminum: new THREE.MeshStandardMaterial({
      color: 0xc8cfd6,
      roughness: 0.34,
      metalness: 0.62
    }),
    led: new THREE.MeshStandardMaterial({
      color: 0xfff8ea,
      emissive: 0xfff1d4,
      emissiveIntensity: 1.12,
      roughness: 0.25,
      metalness: 0.0
    }),
    windowView: new THREE.MeshStandardMaterial({
      map: windowTex,
      emissiveMap: windowTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.56,
      roughness: 0.2,
      metalness: 0.05
    }),
    blinds: new THREE.MeshStandardMaterial({
      map: blindsTex,
      transparent: true,
      opacity: 0.86,
      roughness: 0.6,
      metalness: 0.05,
      depthWrite: false
    }),
    projScreen: new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.02
    }),
    chalkboard: new THREE.MeshStandardMaterial({
      map: chalkTex,
      roughness: 0.88,
      metalness: 0.02
    }),
    clockFace: new THREE.MeshStandardMaterial({
      map: clockTex,
      roughness: 0.42,
      metalness: 0.04
    }),
    posters: new THREE.MeshStandardMaterial({
      map: postersTex,
      roughness: 0.48,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    whiteFixture: new THREE.MeshStandardMaterial({
      color: 0xf4f2ec,
      roughness: 0.46,
      metalness: 0.06
    }),
    coloredProps: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.54,
      metalness: 0.14
    })
  }

  // ---- 几何合批桶（与上面 14 材质 1:1 对应）----
  const B = {
    classFloor: [],
    corrFloor: [],
    wood: [],
    plaster: [],
    aluminum: [],
    led: [],
    windowView: [],
    blinds: [],
    projScreen: [],
    chalkboard: [],
    clockFace: [],
    posters: [],
    whiteFixture: [],
    coloredProps: []
  }

  const pushColorBox = (w, h, d, x, y, z, hex, rotY = 0, rotX = 0, rotZ = 0) => {
    B.coloredProps.push(tintGeo(makeBox(w, h, d, x, y, z, rotY, rotX, rotZ), hex))
  }
  const pushColorCyl = (rt, rb, h, segs, x, y, z, hex, rot = {}) => {
    B.coloredProps.push(tintGeo(makeCylinder(rt, rb, h, segs, x, y, z, rot), hex))
  }

  /** 添加一扇通高铝合金采光大窗（带框、竖挺、窗台、校园窗景与顶部半透百叶帘） */
  const addClassroomWindow = (ox, oy, oz, xWall, cz, winW, winH, yBottom, withBlinds = true) => {
    const cy = oy + yBottom + winH / 2
    const wx = ox + xWall
    const wz = oz + cz
    const fT = 0.055
    const fD = 0.06

    // 窗景玻璃面（微自发光模拟自然天光倾泻，法线 +X）
    B.windowView.push(makePlane(winW - 0.04, winH - 0.04, wx, cy, wz, { rotY: Math.PI / 2 }))

    // 铝合金外框 + 竖中挺 + 上亮横挺 + 窗台压条
    B.aluminum.push(makeBox(fD, fT, winW + fT, wx + 0.025, oy + yBottom + winH, wz))
    B.aluminum.push(makeBox(fD + 0.05, fT, winW + fT * 2, wx + 0.04, oy + yBottom, wz))
    for (const sz of [-1, 1]) {
      B.aluminum.push(makeBox(fD, winH, fT, wx + 0.025, cy, wz + sz * (winW / 2)))
    }
    // 竖中挺 & 上方亮窗横挺
    B.aluminum.push(makeBox(0.045, winH - fT, 0.038, wx + 0.025, cy, wz))
    B.aluminum.push(makeBox(0.045, 0.038, winW - fT, wx + 0.025, oy + yBottom + winH * 0.74, wz))

    // 半透百叶帘（收起至上半段 38%，透出下方蓝天绿树）
    if (withBlinds) {
      const blindH = winH * 0.36
      const blindY = oy + yBottom + winH - fT * 0.6 - blindH / 2
      B.blinds.push(makePlane(winW - 0.08, blindH, wx + 0.045, blindY, wz, { rotY: Math.PI / 2 }))
      // 百叶帘上轨盒 + 下配重杆
      B.aluminum.push(makeBox(0.05, 0.045, winW - 0.04, wx + 0.05, oy + yBottom + winH - 0.035, wz))
      B.aluminum.push(makeBox(0.025, 0.02, winW - 0.06, wx + 0.05, blindY - blindH / 2, wz))
    }
  }

  /** 添加教室四面墙下半段暖木护墙板 + 踢脚线 + 顶部收边压条（避让后墙门洞） */
  const addRoomWainscoting = (ox, oy, oz, w, d, doorW = 2.2) => {
    const innerX = w / 2 - 0.13 // 原内壁在 w/2 - 0.11，内缩 2cm 避 Z-fighting
    const innerZ = d / 2 - 0.13
    const panelH = 0.94
    const baseH = 0.11
    const baseY = oy + 0.016 + baseH / 2
    const panelY = oy + 0.016 + baseH + panelH / 2
    const railY = oy + 0.016 + baseH + panelH + 0.022
    const tPanel = 0.018
    const tBase = 0.022
    const tRail = 0.024

    // 左墙与右墙整段
    for (const sx of [-1, 1]) {
      const len = d - 0.28
      const px = ox + sx * (innerX - tPanel / 2)
      const bx = ox + sx * (innerX - tBase / 2)
      const rx = ox + sx * (innerX - tRail / 2)
      B.wood.push(makeBox(tPanel, panelH, len, px, panelY, oz, 0, 0, 0, 1.2))
      B.wood.push(makeBox(tBase, baseH, len, bx, baseY, oz, 0, 0, 0, 1.2))
      B.wood.push(makeBox(tRail, 0.044, len, rx, railY, oz, 0, 0, 0, 1.2))
    }

    // 前墙整段（z = -innerZ）
    {
      const len = w - 0.28
      B.wood.push(makeBox(len, panelH, tPanel, ox, panelY, oz - innerZ + tPanel / 2, 0, 0, 0, 1.2))
      B.wood.push(makeBox(len, baseH, tBase, ox, baseY, oz - innerZ + tBase / 2, 0, 0, 0, 1.2))
      B.wood.push(makeBox(len, 0.044, tRail, ox, railY, oz - innerZ + tRail / 2, 0, 0, 0, 1.2))
    }

    // 后墙左右两段（严格避开门洞 [-doorW/2 - 0.08, +doorW/2 + 0.08]）
    const halfClear = doorW / 2 + 0.08
    const segW = innerX - halfClear
    if (segW > 0.2) {
      for (const sx of [-1, 1]) {
        const cx = ox + sx * (halfClear + segW / 2)
        B.wood.push(makeBox(segW, panelH, tPanel, cx, panelY, oz + innerZ - tPanel / 2, 0, 0, 0, 1.2))
        B.wood.push(makeBox(segW, baseH, tBase, cx, baseY, oz + innerZ - tBase / 2, 0, 0, 0, 1.2))
        B.wood.push(makeBox(segW, 0.044, tRail, cx, railY, oz + innerZ - tRail / 2, 0, 0, 0, 1.2))
      }
    }
  }

  /** 添加 6 盏嵌入式铝合金格栅 LED 吊顶灯盘（不新增任何 PointLight） */
  const addRoomCeilingLights = (ox, oy, oz, h) => {
    const cy = oy + h - 0.022
    const lw = 1.22
    const ld = 0.58
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-2.35, 0, 2.35]) {
        const x = ox + lx
        const z = oz + lz
        // 发光扩散面板（朝 -Y）
        B.led.push(makePlane(lw - 0.08, ld - 0.08, x, cy - 0.008, z, { rotX: Math.PI / 2 }))
        // 铝合金外框四边 + 3 条防眩格栅横片
        B.aluminum.push(makeBox(lw, 0.032, 0.045, x, cy, z - ld / 2 + 0.02))
        B.aluminum.push(makeBox(lw, 0.032, 0.045, x, cy, z + ld / 2 - 0.02))
        B.aluminum.push(makeBox(0.045, 0.032, ld, x - lw / 2 + 0.02, cy, z))
        B.aluminum.push(makeBox(0.045, 0.032, ld, x + lw / 2 - 0.02, cy, z))
        for (const gx of [-0.32, 0, 0.32]) {
          B.aluminum.push(makeBox(0.022, 0.024, ld - 0.08, x + gx, cy - 0.004, z))
        }
      }
    }
  }

  /** 添加圆形教室挂钟（支持前墙朝 +Z 或右墙朝 -X） */
  const addWallClock = (wx, wy, wz, rotY = 0) => {
    const r = 0.25
    const depth = 0.055
    // 深灰表框（沿本地 Z 轴挤出）
    const rim = new THREE.CylinderGeometry(r, r, depth, 24)
    rim.rotateX(Math.PI / 2)
    if (rotY) rim.rotateY(rotY)
    rim.translate(wx, wy, wz)
    B.coloredProps.push(tintGeo(rim, 0x2b313b))

    // 圆形表盘（CanvasTexture）
    const face = new THREE.CircleGeometry(r * 0.88, 24)
    face.translate(0, 0, depth / 2 + 0.004)
    if (rotY) face.rotateY(rotY)
    face.translate(wx, wy, wz)
    B.clockFace.push(face)
  }

  /** 添加低模笔记本电脑（支持放讲台或学生课桌） */
  const addLaptop = (x, y, z, rotY = 0, scale = 1, bodyHex = 0x3a404a) => {
    const bw = 0.34 * scale
    const bh = 0.014 * scale
    const bd = 0.23 * scale
    const cos = Math.cos(rotY)
    const sin = Math.sin(rotY)
    const toW = (lx, ly, lz) => [x + cos * lx + sin * lz, y + ly, z - sin * lx + cos * lz]

    // 底座
    const [bx, by, bz] = toW(0, bh / 2, 0)
    pushColorBox(bw, bh, bd, bx, by, bz, bodyHex, rotY)
    // 键盘区微深色
    const [kx, ky, kz] = toW(0, bh + 0.002, 0.015 * scale)
    pushColorBox(bw * 0.84, 0.004, bd * 0.56, kx, ky, kz, 0x20242b, rotY)

    // 掀开的屏幕（向 -Z 略后仰 18°）
    const sh = 0.22 * scale
    const tilt = -0.30
    const scCenterY = bh + (sh / 2) * Math.cos(tilt)
    const scCenterZ = -bd / 2 + (sh / 2) * Math.sin(tilt)
    const lidGeo = new THREE.BoxGeometry(bw, sh, 0.012 * scale)
    lidGeo.rotateX(tilt)
    if (rotY) lidGeo.rotateY(rotY)
    const [sx, sy, sz] = toW(0, scCenterY, scCenterZ)
    lidGeo.translate(sx, sy, sz)
    B.coloredProps.push(tintGeo(lidGeo, bodyHex))

    // 浅蓝屏幕显示面
    const scrGeo = new THREE.BoxGeometry(bw * 0.9, sh * 0.86, 0.004 * scale)
    scrGeo.translate(0, 0, 0.007 * scale)
    scrGeo.rotateX(tilt)
    if (rotY) scrGeo.rotateY(rotY)
    scrGeo.translate(sx, sy, sz)
    B.coloredProps.push(tintGeo(scrGeo, 0xd4e6f7))
  }

  /** 添加摊开的课本（彩封 + 白色双页） */
  const addOpenBook = (x, y, z, rotY = 0, coverHex = 0x5b3475) => {
    const cos = Math.cos(rotY)
    const sin = Math.sin(rotY)
    const toW = (lx, ly, lz) => [x + cos * lx + sin * lz, y + ly, z - sin * lx + cos * lz]
    // 封底
    pushColorBox(0.36, 0.008, 0.24, x, y + 0.004, z, coverHex, rotY)
    // 左右略微拱起的白色书页
    for (const side of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.165, 0.014, 0.22)
      g.rotateZ(-side * 0.07)
      if (rotY) g.rotateY(rotY)
      const [px, py, pz] = toW(side * 0.088, 0.015, 0)
      g.translate(px, py, pz)
      B.whiteFixture.push(g)
    }
  }

  /** 添加闭合书本、笔袋或水杯 */
  const addClosedBook = (x, y, z, w, h, d, rotY, coverHex) => {
    pushColorBox(w, h, d, x, y + h / 2, z, coverHex, rotY)
    B.whiteFixture.push(makeBox(w - 0.014, h * 0.72, d - 0.014, x, y + h / 2, z, rotY))
  }

  const addPencilCase = (x, y, z, rotY, hex) => {
    pushColorBox(0.19, 0.044, 0.068, x, y + 0.022, z, hex, rotY)
    // 拉链金属条
    B.aluminum.push(makeBox(0.17, 0.008, 0.012, x, y + 0.046, z, rotY))
  }

  const addCup = (x, y, z, hex, tall = false) => {
    const h = tall ? 0.165 : 0.105
    const r = tall ? 0.036 : 0.04
    pushColorCyl(r, r * 0.88, h, 10, x, y + h / 2, z, hex)
    // 金属瓶盖或杯沿
    B.aluminum.push(makeCylinder(r * 0.96, r * 0.96, 0.018, 10, x, y + h + 0.008, z))
  }

  /* ==================== 1 & 2. 教室装修（01 高精 + 02–08 轻量） ==================== */

  for (const def of roomDefs) {
    const id = def?.theme?.id || def?.room?.id || def?.id || ''
    const origin = toVec3(def?.origin || def?.room?.origin, { x: 5000, y: 0, z: 5000 })
    const { w, d, h } = parseShellSize(def?.room?.shell)
    const ox = origin.x
    const oy = origin.y
    const oz = origin.z
    const isHero = id === 'classroom'

    // 所有 01–08 教室共用：护墙板 + 踢脚线 + 格栅 LED 吊顶灯盘
    addRoomWainscoting(ox, oy, oz, w, d)
    addRoomCeilingLights(ox, oy, oz, h)

    // 左墙采光大窗（x = -w/2 + 0.14 = -4.86；05 自习室跳过中窗以完整避让靠左墙书架标志物）
    const winX = -w / 2 + 0.14
    const winBays = isHero ? [-2.52, 0, 2.52] : [-2.55, 0, 2.55]
    const winW = isHero ? 1.88 : 1.7
    for (const bz of winBays) {
      if (id === 'classroom_5' && Math.abs(bz) < 0.5) continue
      addClassroomWindow(ox, oy, oz, winX, bz, winW, 2.50, 1.14, true)
    }

    // 圆形教室挂钟（02 考场前墙已有 exam_clock 标志物，故改挂右墙上方避免重复）
    if (id === 'classroom_2') {
      addWallClock(ox + w / 2 - 0.15, oy + 3.35, oz - 1.2, -Math.PI / 2)
    } else {
      addWallClock(ox, oy + 3.58, oz - d / 2 + 0.15, 0)
    }

    // 1) 全 8 间教室统一铺设暖灰水磨石 / 木纹复合地砖（彻底告别 02–08 班素灰毛坯地面）
    B.classFloor.push(
      makePlane(w - 0.24, d - 0.24, ox, oy + 0.016, oz, {
        rotX: -Math.PI / 2,
        uvRepeat: [3.8, 3.0]
      })
    )

    // 2) 全 8 间教室统一暖白乳胶漆墙面 + 后墙吸音木格栅（去除灰盒感）
    const upperY = oy + 1.11 + (h - 1.15) / 2
    const upperH = h - 1.15
    const innerX = w / 2 - 0.13
    const innerZ = d / 2 - 0.13
    B.plaster.push(makePlane(w - 0.26, upperH, ox, upperY, oz - innerZ, { rotY: 0, uvRepeat: [3, 1] }))
    B.plaster.push(makePlane(d - 0.26, upperH, ox + innerX, upperY, oz, { rotY: -Math.PI / 2, uvRepeat: [2.5, 1] }))
    B.plaster.push(makePlane(2.4, h - 2.46, ox, oy + 2.46 + (h - 2.46) / 2, oz + innerZ, { rotY: Math.PI, uvRepeat: [1, 0.5] }))
    for (const sx of [-1, 1]) {
      const segW = innerX - 1.18
      B.plaster.push(
        makePlane(segW, upperH, ox + sx * (1.18 + segW / 2), upperY, oz + innerZ, {
          rotY: Math.PI,
          uvRepeat: [1.2, 1]
        })
      )
    }

    // 3) 后墙吸音木格栅条（严格避开门洞 x ∈ [-1.18, 1.18]）
    const slatH = 2.66
    const slatY = oy + 1.13 + slatH / 2
    for (const sx of [-1, 1]) {
      const xMin = sx < 0 ? -4.72 : 1.32
      const xMax = sx < 0 ? -1.32 : 4.72
      const panelW = xMax - xMin
      const panelCx = (xMin + xMax) / 2
      pushColorBox(panelW, slatH, 0.012, ox + panelCx, slatY, oz + innerZ - 0.01, 0x2f333a)
      const step = isHero ? 0.145 : 0.22
      for (let lx = xMin + 0.07; lx <= xMax - 0.05; lx += step) {
        B.wood.push(makeBox(0.046, slatH, 0.026, ox + lx, slatY, oz + innerZ - 0.026, 0, 0, 0, 1.4))
      }
      B.wood.push(makeBox(panelW + 0.04, 0.04, 0.034, ox + panelCx, slatY + slatH / 2 + 0.02, oz + innerZ - 0.024, 0, 0, 0, 1.4))
    }

    // 3.5) 全教室通用精致角落：右前角绿植盆栽 + 右后靠墙暖木储物书柜（带彩色书脊）+ 右墙校园主题挂画
    {
      // 右前角陶瓷盆栽（避开讲台与右前排座位）
      const px = ox + innerX - 0.48
      const pz = oz - innerZ + 0.56
      pushColorCyl(0.22, 0.16, 0.36, 12, px, oy + 0.19, pz, 0xe8e2d8)
      pushColorCyl(0.19, 0.19, 0.04, 12, px, oy + 0.36, pz, 0x4d3a2a)
      pushColorCyl(0.03, 0.045, 0.52, 8, px, oy + 0.62, pz, 0x6b4f35)
      pushColorBox(0.46, 0.42, 0.46, px, oy + 0.96, pz, 0x4b7d42, 0.35)
      pushColorBox(0.34, 0.32, 0.34, px - 0.08, oy + 1.24, pz + 0.04, 0x5c9150, -0.42)
      pushColorBox(0.28, 0.26, 0.28, px + 0.12, oy + 0.84, pz - 0.08, 0x3e6b36, 0.6)

      // 右后贴墙暖木矮书柜（深 0.36m 紧贴右墙，零阻挡走道）
      const bx = ox + innerX - 0.20
      const bz = oz + 1.95
      B.wood.push(makeBox(0.36, 1.18, 1.56, bx, oy + 0.60, bz, 0, 0, 0, 1.2))
      pushColorBox(0.32, 0.96, 1.44, bx - 0.03, oy + 0.62, bz, 0x3a322a)
      B.wood.push(makeBox(0.34, 0.03, 1.48, bx - 0.02, oy + 0.62, bz, 0, 0, 0, 1.2))
      // 书架两层彩色书脊
      const bookCols = [0x5b2c6f, 0x2f5f87, 0xc97b42, 0x487a52, 0x8f3d48, 0xd4a43b, 0x3c6b78]
      for (let k = 0; k < 10; k++) {
        const bzz = bz - 0.56 + k * 0.12
        const bh = 0.24 + (k % 3) * 0.05
        pushColorBox(0.20, bh, 0.055, bx - 0.05, oy + 0.64 + bh / 2, bzz, bookCols[k % bookCols.length])
        if (k % 2 === 0) {
          pushColorBox(0.20, 0.22, 0.06, bx - 0.05, oy + 0.25, bzz + 0.03, bookCols[(k + 3) % bookCols.length])
        }
      }

      // 右墙挂 2 幅港中深校园海报（复用已合批走廊海报图集，零新增 draw call）
      // 背板与乳胶漆墙留出 6mm、海报面再向室内突出 16mm，彻底杜绝 Z-fighting 闪烁
      const posterUvs = [
        [0.005, 0.505, 0.495, 0.995],
        [0.505, 0.505, 0.995, 0.995],
        [0.005, 0.005, 0.495, 0.495],
        [0.505, 0.005, 0.995, 0.495]
      ]
      const seedIdx = Number((id.match(/\d+/) || [1])[0])
      for (let pi = 0; pi < 2; pi++) {
        const pzPos = oz - 0.9 + pi * 1.9
        const uv = posterUvs[(seedIdx + pi) % posterUvs.length]
        B.aluminum.push(makeBox(0.02, 1.34, 1.16, ox + innerX - 0.016, oy + 2.02, pzPos))
        B.posters.push(makePlane(1.1, 1.28, ox + innerX - 0.042, oy + 2.02, pzPos, { rotY: -Math.PI / 2, uvRect: uv }))
      }
    }

    // 4) 天花板中央空调风口（全 8 间统一标配）
    for (const acZ of [-1.65, 1.95]) {
      const ax = ox
      const az = oz + acZ
      const ay = oy + h - 0.02
      B.whiteFixture.push(makeBox(0.64, 0.03, 0.64, ax, ay, az))
      pushColorBox(0.48, 0.014, 0.48, ax, ay - 0.012, az, 0x30363e)
      B.whiteFixture.push(makeBox(0.42, 0.02, 0.42, ax, ay - 0.015, az))
    }

    if (!isHero) {
      // 02–08 间主题教室：补齐前墙深绿双联大黑板 + 铝框 + 木质粉笔槽 + 桌面点缀（03 班避让前排两位同学）
      const cbW = 2.65
      const cbH = 1.36
      const cbY = oy + 1.88
      const cbZ = oz - innerZ + 0.025
      const boards = id === 'classroom_2'
        ? [{ cx: -2.85, uvRect: [0.005, 0.005, 0.495, 0.995] }, { cx: 2.85, uvRect: [0.505, 0.005, 0.995, 0.995] }]
        : [{ cx: -1.42, uvRect: [0.005, 0.005, 0.495, 0.995] }, { cx: 1.42, uvRect: [0.505, 0.005, 0.995, 0.995] }]
      for (const bd of boards) {
        const bx = ox + bd.cx
        B.chalkboard.push(makePlane(cbW, cbH, bx, cbY, cbZ + 0.012, { rotY: 0, uvRect: bd.uvRect }))
        B.aluminum.push(makeBox(cbW + 0.06, 0.036, 0.03, bx, cbY + cbH / 2 + 0.016, cbZ))
        B.aluminum.push(makeBox(cbW + 0.06, 0.036, 0.03, bx, cbY - cbH / 2 - 0.016, cbZ))
        for (const sx of [-1, 1]) {
          B.aluminum.push(makeBox(0.036, cbH + 0.036, 0.03, bx + sx * (cbW / 2 + 0.018), cbY, cbZ))
        }
        B.wood.push(makeBox(cbW + 0.05, 0.04, 0.09, bx, cbY - cbH / 2 - 0.04, cbZ + 0.045, 0, 0, 0, 1.0))
        pushColorBox(0.13, 0.036, 0.055, bx + 0.42, cbY - cbH / 2 - 0.002, cbZ + 0.055, 0x3b4d63)
      }
      // 03 社团活动室后排桌点缀笔记本、课本和水杯，增强生活感
      if (id === 'classroom_3') {
        const dY3 = oy + 0.755
        addLaptop(ox - 2.65, dY3, oz + 1.56, 0.16, 0.9, 0x3d4450)
        addCup(ox - 2.18, dY3, oz + 1.66, 0xe07a5f, true)
        addOpenBook(ox + 2.52, dY3, oz + 1.58, -0.14, 0x5b2c6f)
        addCup(ox + 2.96, dY3, oz + 1.50, 0x5c9ead, false)
        addClosedBook(ox + 0.06, dY3, oz + 2.78, 0.24, 0.028, 0.18, 0.1, 0xc97b42)
      }
      continue
    }

    /* ---------- 以下仅 01 班演示主教室专属投影大屏、讲台道具与桌面细节 ---------- */

    // 4) 讲台区视觉焦点：吊装电动投影大屏「CUHK(SZ) AIE1101 期末展示」（z = -3.18，位于旧黑板前 3.5cm，零遮挡）
    const scrW = 3.04
    const scrH = 1.52
    const scrY = oy + 2.24
    const scrZ = oz - 3.18
    // 幕布主体（微自发光，与背板保持 11mm 清晰间距避免闪烁）
    B.projScreen.push(makePlane(scrW, scrH, ox, scrY, scrZ + 0.02, { rotY: 0 }))
    // 黑色吸光边框背板
    pushColorBox(scrW + 0.12, scrH + 0.10, 0.018, ox, scrY, scrZ, 0x1c2026)
    // 顶部铝合金电动卷轴盒 + 两侧吊杆 + 底部配重杆
    B.aluminum.push(makeBox(scrW + 0.24, 0.095, 0.10, ox, scrY + scrH / 2 + 0.075, scrZ + 0.01))
    B.aluminum.push(makeBox(scrW + 0.14, 0.036, 0.036, ox, scrY - scrH / 2 - 0.05, scrZ + 0.01))
    for (const sx of [-1, 1]) {
      const rodH = h - (scrY - oy + scrH / 2 + 0.12)
      B.aluminum.push(
        makeCylinder(0.016, 0.016, rodH, 8, ox + sx * (scrW / 2 - 0.12), oy + h - rodH / 2, scrZ + 0.01)
      )
    }

    // 5) 两侧深绿粉笔黑板 + 铝合金框 + 木质粉笔槽 + 粉笔/板擦（位于前墙 z = -3.85）
    const cbW = 2.48
    const cbH = 1.34
    const cbY = oy + 1.88
    const cbZ = oz - innerZ + 0.025
    const boards = [
      { cx: -3.26, uvRect: [0.005, 0.005, 0.495, 0.995] },
      { cx: 3.26, uvRect: [0.505, 0.005, 0.995, 0.995] }
    ]
    for (const bd of boards) {
      const bx = ox + bd.cx
      B.chalkboard.push(makePlane(cbW, cbH, bx, cbY, cbZ + 0.012, { rotY: 0, uvRect: bd.uvRect }))
      // 四周细铝框
      B.aluminum.push(makeBox(cbW + 0.07, 0.036, 0.03, bx, cbY + cbH / 2 + 0.016, cbZ))
      B.aluminum.push(makeBox(cbW + 0.07, 0.036, 0.03, bx, cbY - cbH / 2 - 0.016, cbZ))
      for (const sx of [-1, 1]) {
        B.aluminum.push(makeBox(0.036, cbH + 0.036, 0.03, bx + sx * (cbW / 2 + 0.018), cbY, cbZ))
      }
      // 木质粉笔槽
      B.wood.push(makeBox(cbW + 0.06, 0.042, 0.095, bx, cbY - cbH / 2 - 0.042, cbZ + 0.045, 0, 0, 0, 1.0))
      // 几支粉笔 + 黑板擦
      B.whiteFixture.push(makeBox(0.07, 0.012, 0.012, bx - 0.45, cbY - cbH / 2 - 0.015, cbZ + 0.06, 0.12))
      B.whiteFixture.push(makeBox(0.065, 0.012, 0.012, bx - 0.34, cbY - cbH / 2 - 0.015, cbZ + 0.055, -0.08))
      pushColorBox(0.13, 0.038, 0.055, bx + 0.48, cbY - cbH / 2 - 0.002, cbZ + 0.056, 0x3b4d63)
    }

    // 6) 讲台上方微道具（讲台顶面 y = 1.06，严格避让站在 [0, 0, -2.8] 的老师躯干与手臂）
    const podY = oy + 1.06
    // 讲台左侧：笔记本电脑（面向讲师略斜向）
    addLaptop(ox - 0.66, podY, oz - 2.98, 0.28, 1.0, 0x383e48)
    // 讲台右侧：鹅颈麦克风
    pushColorBox(0.11, 0.022, 0.14, ox + 0.46, podY + 0.011, oz - 2.77, 0x22262e, -0.2)
    pushColorCyl(0.008, 0.009, 0.26, 8, ox + 0.45, podY + 0.14, oz - 2.80, 0x1c2026, { rotX: -0.26, rotZ: 0.16 })
    pushColorCyl(0.018, 0.016, 0.052, 10, ox + 0.41, podY + 0.27, oz - 2.83, 0x2f353d, { rotX: -0.85, rotZ: 0.35 })
    // 讲台右后：港中深紫精装教材 + 讲义
    addClosedBook(ox + 0.68, podY, oz - 3.04, 0.26, 0.032, 0.20, -0.18, 0x5b2c6f)
    addClosedBook(ox + 0.66, podY + 0.032, oz - 3.03, 0.22, 0.018, 0.17, 0.08, 0x2f5f7c)

    // 7) 吊装投影仪（正对大屏 z = -3.18；空调风口已全 8 间统一铺设）
    {
      const px = ox
      const py = oy + 3.60
      const pz = oz - 0.55
      // 天花法兰 + 铝合金吊管
      B.aluminum.push(makeBox(0.18, 0.024, 0.18, px, oy + h - 0.014, pz))
      B.aluminum.push(makeCylinder(0.022, 0.022, 0.34, 10, px, oy + h - 0.19, pz))
      // 白色机身
      B.whiteFixture.push(makeBox(0.38, 0.115, 0.30, px, py, pz))
      // 深色镜头筒（朝 -Z 指向投影大屏）+ 镜片微蓝反光
      pushColorCyl(0.044, 0.048, 0.055, 14, px + 0.07, py - 0.005, pz - 0.165, 0x22262e, { rotX: Math.PI / 2 })
      pushColorCyl(0.032, 0.032, 0.012, 12, px + 0.07, py - 0.005, pz - 0.192, 0x7cb8e8, { rotX: Math.PI / 2 })
      // 散热格栅条
      pushColorBox(0.14, 0.045, 0.012, px - 0.09, py, pz - 0.152, 0x454c56)
    }

    // 8) 6 张课桌微细节（桌面顶 y = 0.755，严格避开 3 名同学 3D 模型所在的 [-3.2,-0.45] / [0,-1.15] / [3.2,-0.45]）
    const dY = oy + 0.755
    // 前排左桌 (-3, -1)：避开同学 A (-3.2, -0.45)，摆在右前角
    addClosedBook(ox - 2.62, dY, oz - 1.15, 0.22, 0.022, 0.16, 0.15, 0x3b6998)
    addCup(ox - 2.48, dY, oz - 0.88, 0xd87a56, false)

    // 前排中桌 (0, -1)：同学 B 坐在 (0, -1.15)，仅在最外侧右边缘放低矮笔袋与小杯，零遮挡穿模
    addPencilCase(ox + 0.46, dY, oz - 0.84, 1.48, 0xd49c3d)
    addCup(ox + 0.49, dY, oz - 1.14, 0x5c9ead, false)

    // 前排右桌 (+3, -1)：避开同学 C (+3.2, -0.45)，摆在左前角
    addOpenBook(ox + 2.64, dY, oz - 1.12, -0.18, 0x426b49)
    addPencilCase(ox + 2.54, dY, oz - 0.85, 0.22, 0x7d4c85)

    // 后排左桌 (-3, +1)：全桌净空
    addOpenBook(ox - 3.16, dY, oz + 0.98, 0.12, 0x5b2c6f)
    addPencilCase(ox - 2.66, dY, oz + 0.86, -0.35, 0x3b7a75)
    addCup(ox - 2.56, dY, oz + 1.14, 0xe07a5f, true)

    // 后排中桌 (0, +1)：全桌净空（低模小笔记本 + 水杯 + 课本）
    addLaptop(ox - 0.16, dY, oz + 0.98, 0.18, 0.86, 0x474e59)
    addCup(ox + 0.38, dY, oz + 0.86, 0x5aa0c8, true)
    addClosedBook(ox + 0.30, dY, oz + 1.14, 0.23, 0.024, 0.17, -0.12, 0x8f404a)

    // 后排右桌 (+3, +1)：全桌净空
    addOpenBook(ox + 2.86, dY, oz + 1.02, -0.14, 0x2f5f87)
    addPencilCase(ox + 3.35, dY, oz + 0.88, 0.28, 0xc9933b)
    addCup(ox + 3.38, dY, oz + 1.14, 0x6b9362, false)
  }

  /* ==================== 3. 教学楼 B 独立室内走廊同步装修 ==================== */

  const cOrig = toVec3(corridorOrigin, { x: 4900, y: 0, z: 5000 })
  const cDim = toDim(corridorDim, { w: 36, d: 4.2, h: 3.2 })
  const cx = cOrig.x
  const cy = cOrig.y
  const cz = cOrig.z
  const cW = cDim.w
  const cD = cDim.d
  const cH = cDim.h
  const corrN = cz - cD / 2
  const corrS = cz + cD / 2

  // 3.1 走廊浅灰抛光石材地砖（叠加于 y = cy + 0.012，带拼缝与微反光 roughnessMap）
  B.corrFloor.push(
    makePlane(cW - 0.08, cD - 0.08, cx, cy + 0.012, cz, {
      rotX: -Math.PI / 2,
      uvRepeat: [cW / 1.8, cD / 1.8]
    })
  )

  // 3.2 走廊南墙整排校园蓝天绿树宽景窗（严格避让中间 4.2m 宽 EXIT 玻璃门区域 x ∈ [-2.35, +2.35]）
  const southWinZ = corrS - 0.025
  const southWinCenters = [-15.4, -11.7, -8.0, -4.3, 4.3, 8.0, 11.7, 15.4]
  const swW = 3.16
  const swH = 1.78
  const swYBot = 0.94
  const swCy = cy + swYBot + swH / 2
  for (const wxOff of southWinCenters) {
    const wx = cx + wxOff
    // 窗景玻璃（法线 -Z 面向走廊内）
    B.windowView.push(makePlane(swW - 0.04, swH - 0.04, wx, swCy, southWinZ, { rotY: Math.PI }))
    // 铝合金窗框 + 双竖挺 + 窗台压条
    B.aluminum.push(makeBox(swW + 0.06, 0.055, 0.06, wx, cy + swYBot + swH, southWinZ - 0.02))
    B.aluminum.push(makeBox(swW + 0.10, 0.055, 0.095, wx, cy + swYBot, southWinZ - 0.035))
    for (const sx of [-1, 1]) {
      B.aluminum.push(makeBox(0.055, swH, 0.06, wx + sx * (swW / 2), swCy, southWinZ - 0.02))
    }
    for (const mx of [-swW / 6, swW / 6]) {
      B.aluminum.push(makeBox(0.036, swH - 0.05, 0.045, wx + mx, swCy, southWinZ - 0.02))
    }
  }

  // 走廊南墙窗下暖木护墙裙边 + 踢脚线（避让中间 EXIT 门）
  const southSkirtW = cW / 2 - 2.35
  for (const sx of [-1, 1]) {
    const sxPos = cx + sx * (2.35 + southSkirtW / 2)
    B.wood.push(makeBox(southSkirtW, 0.84, 0.018, sxPos, cy + 0.49, corrS - 0.015, 0, 0, 0, 1.4))
    B.wood.push(makeBox(southSkirtW, 0.10, 0.028, sxPos, cy + 0.06, corrS - 0.02, 0, 0, 0, 1.4))
  }
  // 走廊东西端墙踢脚线
  for (const sx of [-1, 1]) {
    B.wood.push(makeBox(0.028, 0.12, cD - 0.1, cx + sx * (cW / 2 - 0.02), cy + 0.07, cz, 0, 0, 0, 1.4))
  }

  // 3.3 走廊北墙门间 4 幅港中深校园主题海报 / 公告栏（位于 8 扇教室门之间的实墙段，零重叠）
  const doorX = (i) => -cW / 2 + 3.2 + i * ((cW - 6.4) / 7)
  const posterSpecs = [
    { x: (doorX(0) + doorX(1)) / 2, uvRect: [0.005, 0.505, 0.495, 0.995] }, // AIE1101 Exhibition
    { x: (doorX(2) + doorX(3)) / 2, uvRect: [0.505, 0.505, 0.995, 0.995] }, // 学术界对话
    { x: (doorX(4) + doorX(5)) / 2, uvRect: [0.005, 0.005, 0.495, 0.495] }, // 走路不看手机提示
    { x: (doorX(6) + doorX(7)) / 2, uvRect: [0.505, 0.005, 0.995, 0.495] }  // 社团招新
  ]
  const pW = 1.26
  const pH = 1.48
  const pY = cy + 1.62
  const pZ = corrN + 0.032
  for (const ps of posterSpecs) {
    const px = cx + ps.x
    // 海报画面（法线 +Z，与背板保持 13mm 间距避免闪烁）
    B.posters.push(makePlane(pW, pH, px, pY, pZ + 0.022, { rotY: 0, uvRect: ps.uvRect }))
    // 铝合金画框与背板
    pushColorBox(pW + 0.04, pH + 0.04, 0.018, px, pY, pZ, 0x2b313a)
    B.aluminum.push(makeBox(pW + 0.09, 0.042, 0.036, px, pY + pH / 2 + 0.02, pZ + 0.006))
    B.aluminum.push(makeBox(pW + 0.09, 0.042, 0.036, px, pY - pH / 2 - 0.02, pZ + 0.006))
    for (const sx of [-1, 1]) {
      B.aluminum.push(makeBox(0.042, pH + 0.042, 0.036, px + sx * (pW / 2 + 0.022), pY, pZ + 0.006))
    }
  }

  // 3.4 走廊天花连续线性 LED 灯带面板 + 中央辅助筒灯（避让 main.js 已有灯盒 x = ±14.4, ±7.2, 0）
  const ceilY = cy + cH - 0.02
  for (const lz of [-1.22, 1.22]) {
    // 沿走廊南北两侧的连续双线 LED 灯槽（每 2.4m 分段，带铝收边）
    for (let segX = -15.6; segX <= 15.61; segX += 2.6) {
      const sx = cx + segX
      const sz = cz + lz
      B.led.push(makePlane(2.36, 0.14, sx, ceilY - 0.006, sz, { rotX: Math.PI / 2 }))
      B.aluminum.push(makeBox(2.44, 0.026, 0.025, sx, ceilY, sz - 0.082))
      B.aluminum.push(makeBox(2.44, 0.026, 0.025, sx, ceilY, sz + 0.082))
    }
  }
  // 走廊中轴间隙补装嵌入式 LED 筒灯面板（位于 ±16.8, ±10.8, ±3.6）
  for (const dxPos of [-16.8, -10.8, -3.6, 3.6, 10.8, 16.8]) {
    const dx = cx + dxPos
    B.led.push(makePlane(0.28, 0.28, dx, ceilY - 0.008, cz, { rotX: Math.PI / 2 }))
    B.aluminum.push(makeBox(0.36, 0.024, 0.04, dx, ceilY, cz - 0.16))
    B.aluminum.push(makeBox(0.36, 0.024, 0.04, dx, ceilY, cz + 0.16))
    B.aluminum.push(makeBox(0.04, 0.024, 0.36, dx - 0.16, ceilY, cz))
    B.aluminum.push(makeBox(0.04, 0.024, 0.36, dx + 0.16, ceilY, cz))
  }

  // 3.5 角落贴墙装饰：饮水机 + 红色消防栓箱（严格缩在墙边 0.42m 内，绝不阻挡走廊通行）
  // 饮水机：贴西端墙北角（x = cx - 17.78, z = cz - 1.48，正面朝 +X）
  {
    const wx = cx - cW / 2 + 0.21
    const wz = cz - 1.48
    // 白色机身
    B.whiteFixture.push(makeBox(0.38, 1.06, 0.40, wx, cy + 0.54, wz))
    // 顶部塑料承托座
    pushColorCyl(0.145, 0.155, 0.06, 12, wx, cy + 1.09, wz, 0xd8dee6)
    // 透明浅蓝 5 加仑桶装水
    pushColorCyl(0.135, 0.135, 0.36, 14, wx, cy + 1.30, wz, 0x73bce0)
    pushColorCyl(0.11, 0.135, 0.06, 14, wx, cy + 1.51, wz, 0x89caec)
    // 接水凹槽不锈钢背板 + 沥水托盘
    B.aluminum.push(makeBox(0.02, 0.28, 0.30, wx + 0.185, cy + 0.78, wz))
    pushColorBox(0.06, 0.028, 0.28, wx + 0.18, cy + 0.64, wz, 0x3b424c)
    // 红/蓝冷热水龙头按钮
    pushColorBox(0.032, 0.042, 0.04, wx + 0.196, cy + 0.89, wz - 0.065, 0xd43f3a)
    pushColorBox(0.032, 0.042, 0.04, wx + 0.196, cy + 0.89, wz + 0.065, 0x3582c4)
  }

  // 红色消防栓箱：贴北墙西端空白处（x = cx - 16.92, z = corrN + 0.10，远离 01 班门框 x = -15.89）
  {
    const fx = cx - 16.92
    const fy = cy + 1.38
    const fz = corrN + 0.10
    // 消防红主体箱体
    pushColorBox(0.66, 0.94, 0.18, fx, fy, fz, 0xc22b26)
    // 箱门略微凸出饰边
    pushColorBox(0.60, 0.88, 0.02, fx, fy, fz + 0.095, 0xd13630)
    // 上半段浅灰观察玻璃窗 + 内部盘卷水带暗示
    pushColorBox(0.42, 0.34, 0.012, fx, fy + 0.18, fz + 0.106, 0xc9dce6)
    pushColorCyl(0.105, 0.105, 0.008, 12, fx, fy + 0.18, fz + 0.116, 0x8c2320, { rotX: Math.PI / 2 })
    // 白色横向警示标识带
    B.whiteFixture.push(makeBox(0.46, 0.065, 0.014, fx, fy - 0.16, fz + 0.106))
    // 镀铬门把手
    B.aluminum.push(makeBox(0.028, 0.12, 0.032, fx + 0.24, fy - 0.02, fz + 0.114))
  }

  /* ==================== 统一合批上树（共 14 Mesh = 14 Draw Calls） ==================== */

  const addMerged = (geos, mat, name, { castShadow = false, receiveShadow = true, keepColor = false } = {}) => {
    if (!geos.length) return
    const mesh = keepColor
      ? mergeGeosLocal(geos, mat, { name, castShadow, receiveShadow, keepColor: true })
      : mergeStd(geos, mat, { name, castShadow, receiveShadow })
    for (const g of geos) g?.dispose?.()
    if (mesh) group.add(mesh)
  }

  addMerged(B.classFloor, MAT.classFloor, 'dress_classroom_floor', { castShadow: false, receiveShadow: true })
  addMerged(B.corrFloor, MAT.corrFloor, 'dress_corridor_floor', { castShadow: false, receiveShadow: true })
  addMerged(B.wood, MAT.wood, 'dress_wood_trim', { castShadow: true, receiveShadow: true })
  addMerged(B.plaster, MAT.plaster, 'dress_plaster_walls', { castShadow: false, receiveShadow: true })
  addMerged(B.aluminum, MAT.aluminum, 'dress_aluminum_frames', { castShadow: true, receiveShadow: true })
  addMerged(B.led, MAT.led, 'dress_led_panels', { castShadow: false, receiveShadow: false })
  addMerged(B.windowView, MAT.windowView, 'dress_window_views', { castShadow: false, receiveShadow: false })
  addMerged(B.blinds, MAT.blinds, 'dress_window_blinds', { castShadow: false, receiveShadow: false })
  addMerged(B.projScreen, MAT.projScreen, 'dress_projection_screen', { castShadow: false, receiveShadow: false })
  addMerged(B.chalkboard, MAT.chalkboard, 'dress_chalkboards', { castShadow: false, receiveShadow: true })
  addMerged(B.clockFace, MAT.clockFace, 'dress_clock_faces', { castShadow: false, receiveShadow: true })
  addMerged(B.posters, MAT.posters, 'dress_corridor_posters', { castShadow: false, receiveShadow: true })
  addMerged(B.whiteFixture, MAT.whiteFixture, 'dress_white_fixtures', { castShadow: true, receiveShadow: true })
  addMerged(B.coloredProps, MAT.coloredProps, 'dress_colored_props', {
    castShadow: true,
    receiveShadow: true,
    keepColor: true
  })

  if (scene && typeof scene.add === 'function') {
    scene.add(group)
  }

  return { group }
}
