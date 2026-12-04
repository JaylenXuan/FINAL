const CARD_WIDTH = 1600
const CARD_HEIGHT = 1040
const SLOT_COUNT = 4
const COLLAGE_GAP = 24

const DEFAULT_TITLE = 'CUHKSZ 2026 毕业明信片合集'
const DEFAULT_SUBTITLE = '香港中文大学（深圳）紫金典藏 / Campus Sandbox 2026'
const FONT_SANS = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

const POSTCARD_STYLES = `
.aie-postcard-root,
.aie-postcard-root * {
  box-sizing: border-box;
}
.aie-postcard-root {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  color: #f8f1e3;
  font-family: "Inter", "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  background:
    radial-gradient(circle at 50% 16%, rgba(126, 85, 173, .42), transparent 44%),
    radial-gradient(circle at 82% 84%, rgba(226, 183, 85, .2), transparent 38%),
    linear-gradient(145deg, rgba(17, 10, 29, .94), rgba(31, 18, 48, .91) 54%, rgba(13, 12, 22, .96));
  backdrop-filter: blur(18px) saturate(1.15);
  -webkit-backdrop-filter: blur(18px) saturate(1.15);
  transition: opacity .28s ease, visibility .28s ease;
}
.aie-postcard-root.is-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.aie-postcard-root button {
  margin: 0;
  font: inherit;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
}
.aie-postcard-root button:focus-visible {
  outline: 2px solid #efcd76;
  outline-offset: 3px;
}
.aie-postcard-halo {
  position: absolute;
  width: min(1100px, 92vw);
  height: min(760px, 82vh);
  border-radius: 50%;
  pointer-events: none;
  background: radial-gradient(circle, rgba(183, 139, 232, .16), transparent 68%);
  filter: blur(18px);
}
.aie-postcard-shell {
  position: relative;
  width: min(1040px, 94vw);
  max-height: calc(100vh - 28px);
  overflow: auto;
  padding: 20px 26px 18px;
  border: 1px solid rgba(230, 193, 103, .48);
  border-radius: 22px;
  background:
    linear-gradient(130deg, rgba(255, 255, 255, .075), transparent 32%),
    linear-gradient(155deg, rgba(47, 27, 71, .9), rgba(18, 16, 30, .94));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, .12),
    0 36px 100px rgba(0, 0, 0, .62),
    0 0 0 6px rgba(16, 10, 26, .58),
    0 0 0 7px rgba(222, 181, 89, .18);
  transform: translateY(12px) scale(.985);
  transition: transform .36s cubic-bezier(.2, .85, .24, 1);
  scrollbar-width: thin;
  scrollbar-color: rgba(231, 196, 110, .34) transparent;
}
.aie-postcard-root.is-open .aie-postcard-shell {
  transform: translateY(0) scale(1);
}
.aie-postcard-shell::before {
  content: "";
  position: absolute;
  inset: 8px;
  border: 1px solid rgba(231, 196, 110, .16);
  border-radius: 16px;
  pointer-events: none;
}
.aie-postcard-header {
  position: relative;
  padding-right: 170px;
  padding-bottom: 16px;
}
.aie-postcard-eyebrow {
  color: #e7c877;
  font: 750 11px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .18em;
}
.aie-postcard-title {
  margin: 8px 0 0;
  color: #fff7e7;
  font-size: clamp(21px, 2.5vw, 31px);
  font-weight: 760;
  letter-spacing: .045em;
  line-height: 1.22;
}
.aie-postcard-subtitle {
  margin: 7px 0 0;
  color: rgba(241, 231, 250, .68);
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: .045em;
  line-height: 1.45;
}
.aie-postcard-postage {
  position: absolute;
  top: 22px;
  right: 20px;
  width: 92px;
  height: 108px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 1px solid rgba(98, 61, 126, .6);
  border-radius: 3px;
  background:
    repeating-linear-gradient(135deg, rgba(91, 53, 121, .06) 0 2px, transparent 2px 7px),
    linear-gradient(150deg, #fff8e9, #eadcc0);
  box-shadow: 0 10px 26px rgba(0, 0, 0, .32);
  color: #4a2b63;
  transform: rotate(3deg);
}
.aie-postcard-postage::before,
.aie-postcard-postage::after {
  content: "";
  position: absolute;
  left: -5px;
  right: -5px;
  height: 7px;
  background: radial-gradient(circle at 5px 0, transparent 5px, #2b1c3f 5.5px) repeat-x;
  background-size: 10px 7px;
}
.aie-postcard-postage::before { top: -5px; }
.aie-postcard-postage::after { bottom: -5px; transform: rotate(180deg); }
.aie-postcard-postage span,
.aie-postcard-postage small {
  font: 750 8px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .12em;
}
.aie-postcard-postage b {
  font: 800 29px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: -.06em;
}
.aie-postcard-circular-stamp {
  position: absolute;
  top: 138px;
  right: 26px;
  width: 92px;
  height: 92px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 2px solid rgba(232, 192, 100, .72);
  border-radius: 50%;
  color: #e9c875;
  text-align: center;
  transform: rotate(-11deg);
  opacity: .92;
  pointer-events: none;
}
.aie-postcard-circular-stamp::before {
  content: "";
  position: absolute;
  inset: 5px;
  border: 1px dashed rgba(232, 192, 100, .64);
  border-radius: 50%;
}
.aie-postcard-circular-stamp__year {
  font: 800 15px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .06em;
}
.aie-postcard-circular-stamp__zh {
  font-size: 10px;
  font-weight: 750;
  letter-spacing: .08em;
}
.aie-postcard-circular-stamp__date {
  font: 600 8px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .02em;
}
.aie-postcard-stage {
  position: relative;
  margin-top: 4px;
}
.aie-postcard-card-frame {
  position: relative;
  overflow: hidden;
  padding: 10px;
  border: 1px solid rgba(244, 220, 160, .72);
  border-radius: 10px;
  background:
    repeating-linear-gradient(0deg, rgba(87, 57, 104, .032) 0 1px, transparent 1px 6px),
    repeating-linear-gradient(90deg, rgba(87, 57, 104, .026) 0 1px, transparent 1px 8px),
    linear-gradient(150deg, #fffdf6, #f1e6d2);
  box-shadow:
    0 20px 46px rgba(0, 0, 0, .46),
    inset 0 0 0 1px rgba(255, 255, 255, .7);
}
.aie-postcard-paper-grain {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 12% 18%, rgba(129, 87, 147, .08), transparent 30%),
    radial-gradient(circle at 88% 72%, rgba(181, 139, 62, .08), transparent 34%);
  mix-blend-mode: multiply;
}
.aie-postcard-preview {
  position: relative;
  display: block;
  width: auto;
  max-width: 100%;
  max-height: min(62vh, 640px);
  margin: 0 auto;
  aspect-ratio: 1600 / 1040;
  border-radius: 5px;
  background: #f6ecd8;
  object-fit: contain;
  user-select: none;
}
.aie-postcard-preview-loading {
  position: absolute;
  left: 50%;
  bottom: 24px;
  padding: 8px 15px;
  border: 1px solid rgba(232, 192, 100, .6);
  border-radius: 999px;
  background: rgba(29, 18, 42, .86);
  color: #ffe4a6;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: .05em;
  opacity: 0;
  transform: translateX(-50%);
  transition: opacity .2s ease;
}
.aie-postcard-preview-loading.is-visible {
  opacity: 1;
}
.aie-postcard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding-top: 17px;
}
.aie-postcard-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.aie-postcard-progress-count {
  color: #f7d789;
  font: 800 18px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .06em;
}
.aie-postcard-progress-text {
  color: rgba(238, 229, 246, .65);
  font-size: 11.5px;
  line-height: 1.4;
}
.aie-postcard-root.is-complete .aie-postcard-progress-count {
  text-shadow: 0 0 14px rgba(246, 198, 91, .65);
}
.aie-postcard-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
}
.aie-postcard-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 42px;
  padding: 10px 18px;
  border: 1px solid rgba(239, 223, 246, .26);
  border-radius: 11px;
  background: rgba(255, 255, 255, .07);
  color: #f7f1e8;
  font-size: 13px;
  font-weight: 680;
  letter-spacing: .035em;
  cursor: pointer;
  transition: transform .16s ease, background .16s ease, border-color .16s ease, box-shadow .16s ease;
}
.aie-postcard-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(232, 199, 117, .72);
  background: rgba(255, 255, 255, .12);
}
.aie-postcard-btn:active {
  transform: translateY(0) scale(.98);
}
.aie-postcard-btn.is-primary {
  border-color: rgba(244, 205, 113, .92);
  background: linear-gradient(125deg, #68409a, #9b7034);
  box-shadow: 0 10px 26px rgba(0, 0, 0, .34), 0 0 22px rgba(238, 193, 92, .2);
  color: #fff7df;
}
.aie-postcard-btn.is-primary:hover {
  border-color: #ffe5a0;
  background: linear-gradient(125deg, #7b4cad, #ae803b);
}
.aie-postcard-btn:disabled {
  cursor: wait;
  opacity: .62;
  transform: none;
}
.aie-postcard-btn-kbd {
  padding: 2px 7px;
  border: 1px solid rgba(255, 255, 255, .18);
  border-radius: 6px;
  background: rgba(255, 255, 255, .1);
  color: rgba(255, 250, 240, .86);
  font: 650 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .04em;
}
.aie-postcard-toast {
  position: absolute;
  left: 50%;
  bottom: 76px;
  z-index: 3;
  padding: 8px 16px;
  border: 1px solid rgba(242, 204, 113, .8);
  border-radius: 999px;
  background: rgba(26, 17, 38, .94);
  box-shadow: 0 12px 30px rgba(0, 0, 0, .42);
  color: #ffe3a1;
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: .035em;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%) translateY(8px);
  transition: opacity .2s ease, transform .2s ease;
}
.aie-postcard-toast.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
@media (max-width: 860px) {
  .aie-postcard-root { padding: 10px; }
  .aie-postcard-shell { padding: 22px 18px 18px; width: 100%; }
  .aie-postcard-header { padding-right: 118px; }
  .aie-postcard-postage { width: 66px; height: 80px; top: 18px; right: 14px; }
  .aie-postcard-postage b { font-size: 22px; }
  .aie-postcard-circular-stamp { top: 112px; right: 16px; width: 68px; height: 68px; }
  .aie-postcard-circular-stamp__year { font-size: 11px; }
  .aie-postcard-circular-stamp__zh { font-size: 8px; }
  .aie-postcard-circular-stamp__date { font-size: 6px; }
  .aie-postcard-footer { flex-direction: column; align-items: stretch; }
  .aie-postcard-actions { justify-content: stretch; }
  .aie-postcard-btn { flex: 1 1 auto; }
}
@media (prefers-reduced-motion: reduce) {
  .aie-postcard-root,
  .aie-postcard-root .aie-postcard-shell,
  .aie-postcard-root .aie-postcard-btn,
  .aie-postcard-root .aie-postcard-toast {
    transition-duration: .01ms;
  }
}
`

function pad2(value) {
  return String(value).padStart(2, '0')
}

function pickString(value, fallback = '') {
  if (typeof value === 'string') return value.trim() || fallback
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return fallback
}

function formatStampDate(date = new Date()) {
  return `${date.getFullYear()} / ${pad2(date.getMonth() + 1)} / ${pad2(date.getDate())}`
}

function normalizePhotos(photos) {
  const list = Array.isArray(photos) ? photos.slice(0, SLOT_COUNT) : []
  const fallbackDate = formatStampDate()
  return Array.from({ length: SLOT_COUNT }, (_, index) => {
    const raw = list[index]
    const source = typeof raw === 'string'
      ? raw
      : pickString(raw?.dataUrl || raw?.imageDataUrl || raw?.src || raw?.frame)
    const number = pad2(index + 1)
    return {
      index,
      id: pickString(typeof raw === 'object' ? raw?.id : '', `landmark_${number}`),
      title: pickString(typeof raw === 'object' ? raw?.title : '', `校园地标 ${number}`),
      subtitle: pickString(typeof raw === 'object' ? raw?.subtitle : '', '香港中文大学（深圳）校园地标'),
      dateText: pickString(typeof raw === 'object' ? raw?.dateText : '', fallbackDate),
      source
    }
  })
}

function roundRectPath(ctx, x, y, w, h, radius) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function clipText(ctx, text, maxWidth) {
  const value = String(text || '')
  if (ctx.measureText(value).width <= maxWidth) return value
  let output = value
  while (output.length > 1 && ctx.measureText(`${output}…`).width > maxWidth) {
    output = output.slice(0, -1)
  }
  return `${output}…`
}

function drawCoverImage(ctx, img, dx, dy, dw, dh) {
  const iw = img.naturalWidth || img.width || 1
  const ih = img.naturalHeight || img.height || 1
  const srcRatio = iw / ih
  const dstRatio = dw / dh
  let sx = 0
  let sy = 0
  let sw = iw
  let sh = ih
  if (srcRatio > dstRatio) {
    sw = ih * dstRatio
    sx = (iw - sw) / 2
  } else {
    sh = iw / dstRatio
    sy = (ih - sh) / 2
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
}

function drawPaperTexture(ctx) {
  const paper = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT)
  paper.addColorStop(0, '#fffdf6')
  paper.addColorStop(0.52, '#f8efdf')
  paper.addColorStop(1, '#eadcc2')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  let seed = 20261204
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 2200; i++) {
    const x = random() * CARD_WIDTH
    const y = random() * CARD_HEIGHT
    const size = 0.5 + random() * 1.8
    ctx.fillStyle = random() > 0.55
      ? 'rgba(94, 58, 112, 0.055)'
      : 'rgba(176, 133, 54, 0.05)'
    ctx.fillRect(x, y, size, size)
  }
  ctx.strokeStyle = 'rgba(92, 59, 109, 0.045)'
  ctx.lineWidth = 1
  for (let y = 18; y < CARD_HEIGHT; y += 9) {
    ctx.beginPath()
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(CARD_WIDTH, y + 0.5)
    ctx.stroke()
  }
}

function drawPhotoCell(ctx, item, img, x, y, w, h) {
  ctx.save()
  ctx.shadowColor = 'rgba(44, 25, 61, 0.34)'
  ctx.shadowBlur = 22
  ctx.shadowOffsetY = 11
  ctx.fillStyle = '#fffdf7'
  roundRectPath(ctx, x, y, w, h, 12)
  ctx.fill()
  ctx.restore()

  ctx.save()
  roundRectPath(ctx, x + 12, y + 12, w - 24, h - 24, 8)
  ctx.clip()

  if (img) {
    drawCoverImage(ctx, img, x + 12, y + 12, w - 24, h - 24)
  } else {
    const empty = ctx.createLinearGradient(x, y, x + w, y + h)
    empty.addColorStop(0, '#e7ddca')
    empty.addColorStop(0.5, '#ddd0e4')
    empty.addColorStop(1, '#c9b8d6')
    ctx.fillStyle = empty
    ctx.fillRect(x + 12, y + 12, w - 24, h - 24)
    ctx.strokeStyle = 'rgba(82, 50, 105, 0.18)'
    ctx.lineWidth = 2
    for (let k = -h; k < w; k += 36) {
      ctx.beginPath()
      ctx.moveTo(x + 12 + k, y + h - 12)
      ctx.lineTo(x + 12 + k + h, y + 12)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(65, 38, 84, 0.5)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 78px ${FONT_MONO}`
    ctx.fillText(pad2(item.index + 1), x + w / 2, y + h / 2 - 12)
    ctx.font = `700 15px ${FONT_MONO}`
    ctx.fillText('PENDING / CUHKSZ ARCHIVE', x + w / 2, y + h / 2 + 48)
  }

  const shade = ctx.createLinearGradient(0, y + h - 150, 0, y + h - 12)
  shade.addColorStop(0, 'rgba(23, 14, 34, 0)')
  shade.addColorStop(1, 'rgba(23, 14, 34, 0.78)')
  ctx.fillStyle = shade
  ctx.fillRect(x + 12, y + h - 150, w - 24, 138)
  ctx.restore()

  ctx.save()
  ctx.fillStyle = 'rgba(255, 250, 239, 0.94)'
  roundRectPath(ctx, x + 24, y + 24, 52, 30, 15)
  ctx.fill()
  ctx.fillStyle = '#573475'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 14px ${FONT_MONO}`
  ctx.fillText(pad2(item.index + 1), x + 50, y + 39)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fffaf0'
  ctx.font = `750 27px ${FONT_SANS}`
  ctx.fillText(clipText(ctx, item.title, w - 110), x + 28, y + h - 55)
  ctx.fillStyle = 'rgba(255, 246, 228, 0.78)'
  ctx.font = `500 16px ${FONT_SANS}`
  ctx.fillText(clipText(ctx, img ? item.subtitle : 'LANDMARK PENDING', w - 110), x + 28, y + h - 30)

  ctx.textAlign = 'right'
  ctx.font = `650 13px ${FONT_MONO}`
  ctx.fillStyle = 'rgba(255, 240, 210, 0.72)'
  ctx.fillText(clipText(ctx, item.dateText, 125), x + w - 26, y + h - 30)
  ctx.restore()

  ctx.strokeStyle = 'rgba(91, 56, 119, 0.24)'
  ctx.lineWidth = 1.5
  roundRectPath(ctx, x + 12, y + 12, w - 24, h - 24, 8)
  ctx.stroke()
}

function drawPostageStamp(ctx, x, y, w, h) {
  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 6
  ctx.fillStyle = '#f9eed5'
  roundRectPath(ctx, x, y, w, h, 3)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.fillStyle = '#2d1942'
  const notch = 5
  for (let px = x + notch; px < x + w; px += 14) {
    ctx.beginPath()
    ctx.arc(px, y, notch, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px, y + h, notch, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let py = y + notch; py < y + h; py += 14) {
    ctx.beginPath()
    ctx.arc(x, py, notch, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + w, py, notch, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.strokeStyle = 'rgba(95, 57, 122, 0.55)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 3])
  ctx.strokeRect(x + 11, y + 11, w - 22, h - 22)
  ctx.setLineDash([])
  ctx.fillStyle = '#4c2d68'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 13px ${FONT_MONO}`
  ctx.fillText('CUHKSZ', x + w / 2, y + 32)
  ctx.font = `800 47px ${FONT_MONO}`
  ctx.fillText('2026', x + w / 2, y + 78)
  ctx.font = `700 11px ${FONT_MONO}`
  ctx.fillText('POSTAGE', x + w / 2, y + h - 26)
  ctx.restore()
}

function drawPostmark(ctx, cx, cy, dateText) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.13)
  ctx.strokeStyle = 'rgba(238, 197, 104, 0.92)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 76, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([5, 4])
  ctx.lineWidth = 1.7
  ctx.beginPath()
  ctx.arc(0, 0, 66, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'rgba(250, 220, 148, 0.96)'
  ctx.font = `800 16px ${FONT_MONO}`
  ctx.fillText('CUHKSZ', 0, -30)
  ctx.font = `700 15px ${FONT_SANS}`
  ctx.fillText('毕业纪念', 0, -6)
  ctx.font = `650 13px ${FONT_MONO}`
  ctx.fillText(clipText(ctx, dateText, 124), 0, 20)
  ctx.font = `600 10px ${FONT_MONO}`
  ctx.fillText('GRADUATION 2026', 0, 43)
  ctx.restore()
}

function drawPlaque(ctx, items, dateText) {
  const x = 1036
  const y = 134
  const w = 500
  const h = 794

  ctx.save()
  ctx.shadowColor = 'rgba(25, 13, 40, 0.42)'
  ctx.shadowBlur = 26
  ctx.shadowOffsetY = 12
  const plaque = ctx.createLinearGradient(x, y, x + w, y + h)
  plaque.addColorStop(0, '#45265e')
  plaque.addColorStop(0.52, '#2b1742')
  plaque.addColorStop(1, '#3a2450')
  ctx.fillStyle = plaque
  roundRectPath(ctx, x, y, w, h, 14)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(232, 192, 100, 0.9)'
  ctx.lineWidth = 3
  roundRectPath(ctx, x + 8, y + 8, w - 16, h - 16, 10)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(232, 192, 100, 0.28)'
  ctx.lineWidth = 1.5
  roundRectPath(ctx, x + 18, y + 18, w - 36, h - 36, 7)
  ctx.stroke()
  ctx.restore()

  const center = x + w / 2
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgba(236, 199, 115, 0.82)'
  ctx.font = `700 15px ${FONT_MONO}`
  ctx.fillText('PURPLE / GOLD CREST', center, y + 58)

  ctx.strokeStyle = 'rgba(238, 199, 110, 0.88)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(center, y + 112, 34, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(center, y + 112, 27, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#f7d88d'
  ctx.font = `800 17px ${FONT_SANS}`
  ctx.fillText('博文', center, y + 108)
  ctx.font = `800 17px ${FONT_SANS}`
  ctx.fillText('约礼', center, y + 129)

  ctx.fillStyle = '#fff1c9'
  ctx.font = `800 45px ${FONT_MONO}`
  ctx.fillText('CUHK(SZ)', center, y + 210)
  ctx.fillStyle = '#f6d17d'
  ctx.font = `800 72px ${FONT_MONO}`
  ctx.fillText('2026', center, y + 286)
  ctx.fillStyle = 'rgba(255, 244, 221, 0.92)'
  ctx.font = `650 26px ${FONT_SANS}`
  ctx.fillText('香港中文大学（深圳）', center, y + 330)

  ctx.strokeStyle = 'rgba(238, 199, 110, 0.4)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(x + 52, y + 360)
  ctx.lineTo(x + w - 52, y + 360)
  ctx.stroke()

  ctx.fillStyle = 'rgba(238, 199, 110, 0.78)'
  ctx.font = `700 15px ${FONT_MONO}`
  ctx.fillText('LONGGANG / SHENZHEN', center, y + 394)
  ctx.fillStyle = '#fff3d5'
  ctx.font = `700 22px ${FONT_MONO}`
  ctx.fillText('22.688° N / 114.211° E', center, y + 428)

  drawPostageStamp(ctx, x + 48, y + 466, 126, 152)
  drawPostmark(ctx, x + w - 112, y + 548, dateText)

  ctx.strokeStyle = 'rgba(238, 199, 110, 0.36)'
  ctx.beginPath()
  ctx.moveTo(x + 52, y + 652)
  ctx.lineTo(x + w - 52, y + 652)
  ctx.stroke()

  ctx.fillStyle = '#f9dfa1'
  ctx.font = `750 29px ${FONT_SANS}`
  ctx.fillText('博文约礼', center, y + 704)
  ctx.fillStyle = 'rgba(255, 244, 221, 0.8)'
  ctx.font = `650 17px ${FONT_MONO}`
  ctx.fillText('Campus Sandbox 2026', center, y + 740)
  ctx.fillStyle = 'rgba(238, 199, 110, 0.62)'
  ctx.font = `600 13px ${FONT_MONO}`
  const collected = items.filter((item) => item.source).length
  ctx.fillText(`COLLECTED ${collected} / 4 / COMMEMORATIVE EDITION`, center, y + 770)
  ctx.restore()
}

function drawComposite(canvas, items, images, dateText) {
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  drawPaperTexture(ctx)

  ctx.strokeStyle = 'rgba(85, 51, 111, 0.6)'
  ctx.lineWidth = 10
  ctx.strokeRect(13, 13, CARD_WIDTH - 26, CARD_HEIGHT - 26)
  ctx.strokeStyle = 'rgba(183, 139, 57, 0.92)'
  ctx.lineWidth = 3
  ctx.strokeRect(27, 27, CARD_WIDTH - 54, CARD_HEIGHT - 54)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#3a2252'
  ctx.font = `800 40px ${FONT_SANS}`
  ctx.fillText('CUHK(SZ) 2026', 64, 86)
  ctx.fillStyle = 'rgba(85, 51, 111, 0.7)'
  ctx.font = `700 18px ${FONT_MONO}`
  ctx.textAlign = 'right'
  ctx.fillText('GRADUATION POSTCARD / LONGGANG', CARD_WIDTH - 64, 82)
  ctx.strokeStyle = 'rgba(183, 139, 57, 0.42)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(64, 106)
  ctx.lineTo(CARD_WIDTH - 64, 106)
  ctx.stroke()

  const collageX = 64
  const collageY = 132
  const collageW = 930
  const collageH = 794
  const cellW = (collageW - COLLAGE_GAP) / 2
  const cellH = (collageH - COLLAGE_GAP) / 2
  for (let i = 0; i < SLOT_COUNT; i++) {
    const col = i % 2
    const row = Math.floor(i / 2)
    drawPhotoCell(
      ctx,
      items[i],
      images[i],
      collageX + col * (cellW + COLLAGE_GAP),
      collageY + row * (cellH + COLLAGE_GAP),
      cellW,
      cellH
    )
  }

  drawPlaque(ctx, items, dateText)
  ctx.restore()
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas toBlob is unavailable'))
      return
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Canvas toBlob returned no blob'))
    }, 'image/png')
  })
}

/**
 * CUHKSZ 2026 毕业明信片合集弹窗与高清合成导出模块。
 * 只负责独立浮层与 Canvas 成品，不接管游戏输入或系统状态。
 */
export function createPostcardSystem({ audio, setHudHidden } = {}) {
  const style = document.createElement('style')
  style.dataset.aiePostcard = ''
  style.textContent = POSTCARD_STYLES
  document.head.appendChild(style)

  const root = document.createElement('div')
  root.className = 'aie-postcard-root'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', DEFAULT_TITLE)
  root.innerHTML = `
    <div class="aie-postcard-halo" aria-hidden="true"></div>
    <section class="aie-postcard-shell" data-postcard-shell>
      <div class="aie-postcard-postage" aria-hidden="true">
        <span>CUHKSZ</span>
        <b>2026</b>
        <small>POSTAGE</small>
      </div>
      <header class="aie-postcard-header">
        <div class="aie-postcard-eyebrow">MUSEUM SOUVENIR EDITION / 紫金典藏</div>
        <h2 class="aie-postcard-title" data-postcard-title>${DEFAULT_TITLE}</h2>
        <p class="aie-postcard-subtitle" data-postcard-subtitle>${DEFAULT_SUBTITLE}</p>
      </header>
      <div class="aie-postcard-stage">
        <div class="aie-postcard-card-frame">
          <div class="aie-postcard-paper-grain" aria-hidden="true"></div>
          <img class="aie-postcard-preview" data-postcard-preview alt="CUHKSZ 2026 校园纪念明信片高清合成预览" draggable="false" />
          <div class="aie-postcard-preview-loading" data-postcard-loading>正在合成紫金典藏明信片</div>
        </div>
      </div>
      <footer class="aie-postcard-footer">
        <div class="aie-postcard-progress">
          <span class="aie-postcard-progress-count" data-postcard-count>0 / 4</span>
          <span class="aie-postcard-progress-text" data-postcard-progress-text>等待收录校园地标照片</span>
        </div>
        <div class="aie-postcard-actions">
          <button type="button" class="aie-postcard-btn is-primary" data-postcard-action="save">保存高清明信片 PNG</button>
          <button type="button" class="aie-postcard-btn" data-postcard-action="close">继续漫游校园 <span class="aie-postcard-btn-kbd">Space / Esc</span></button>
        </div>
      </footer>
      <div class="aie-postcard-toast" data-postcard-toast role="status" aria-live="polite"></div>
    </section>
  `
  ;(document.body || document.documentElement).appendChild(root)

  const titleEl = root.querySelector('[data-postcard-title]')
  const subtitleEl = root.querySelector('[data-postcard-subtitle]')
  const stampDateEl = root.querySelector('[data-postcard-stamp-date]')
  const countEl = root.querySelector('[data-postcard-count]')
  const progressTextEl = root.querySelector('[data-postcard-progress-text]')
  const previewEl = root.querySelector('[data-postcard-preview]')
  const loadingEl = root.querySelector('[data-postcard-loading]')
  const toastEl = root.querySelector('[data-postcard-toast]')
  const saveBtn = root.querySelector('[data-postcard-action="save"]')

  const compositeCanvas = document.createElement('canvas')
  compositeCanvas.width = CARD_WIDTH
  compositeCanvas.height = CARD_HEIGHT

  let disposed = false
  let openFlag = false
  let hudHiddenByUs = false
  let composeSeq = 0
  let composePromise = Promise.resolve()
  let previewUrl = ''
  let toastTimer = 0
  let saving = false

  function play(kind) {
    try {
      if (kind === 'confirm') audio?.confirm?.()
      else audio?.select?.()
    } catch {
      // 音频异常不影响明信片流程
    }
  }

  function releasePointerLock() {
    if (!document.pointerLockElement) return
    try {
      document.exitPointerLock()
    } catch {
      // 浏览器可能拒绝在非用户手势中释放指针锁
    }
  }

  function showToast(message) {
    if (!toastEl) return
    toastEl.textContent = message
    toastEl.classList.add('is-visible')
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible')
      toastTimer = 0
    }, 2300)
  }

  async function publishPreview(seq) {
    try {
      const blob = await canvasToBlob(compositeCanvas)
      if (disposed || seq !== composeSeq) return
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      previewUrl = URL.createObjectURL(blob)
      previewEl.src = previewUrl
      loadingEl.classList.remove('is-visible')
    } catch {
      if (disposed || seq !== composeSeq) return
      try {
        previewEl.src = compositeCanvas.toDataURL('image/png')
        loadingEl.classList.remove('is-visible')
      } catch {
        loadingEl.textContent = '预览生成失败，请重试'
      }
    }
  }

  async function composePostcard(items) {
    const seq = ++composeSeq
    const dateText = formatStampDate()
    loadingEl.textContent = '正在合成紫金典藏明信片'
    loadingEl.classList.add('is-visible')

    const images = await Promise.all(items.map((item) => loadImage(item.source)))
    if (disposed || seq !== composeSeq) return
    drawComposite(compositeCanvas, items, images, dateText)
    await publishPreview(seq)
  }

  function open(photos, opts = {}) {
    if (disposed) return
    const options = opts && typeof opts === 'object' ? opts : {}
    const items = normalizePhotos(photos)
    const collected = items.filter((item) => item.source).length
    const dateText = formatStampDate()

    titleEl.textContent = pickString(options.title, DEFAULT_TITLE)
    subtitleEl.textContent = pickString(options.subtitle, DEFAULT_SUBTITLE)
    if (stampDateEl) stampDateEl.textContent = dateText
    countEl.textContent = `${collected} / ${SLOT_COUNT}`
    progressTextEl.textContent = collected === SLOT_COUNT
      ? '四景齐备 / 紫金典藏完成'
      : `已收录 ${collected} 张 / 还可补拍 ${SLOT_COUNT - collected} 张`
    root.classList.toggle('is-complete', collected === SLOT_COUNT)
    root.classList.add('is-open')
    openFlag = true

    releasePointerLock()
    if (typeof setHudHidden === 'function') {
      try {
        setHudHidden(true)
        hudHiddenByUs = true
      } catch {
        hudHiddenByUs = false
      }
    }

    play('select')
    composePromise = composePostcard(items)
    setTimeout(() => {
      if (openFlag && !disposed) {
        try {
          root.querySelector('[data-postcard-action="close"]')?.focus({ preventScroll: true })
        } catch {
          // 老浏览器不支持 focus 选项时忽略
        }
      }
    }, 80)
  }

  function close() {
    if (disposed || !openFlag) return
    openFlag = false
    root.classList.remove('is-open')
    loadingEl.classList.remove('is-visible')

    if (hudHiddenByUs && typeof setHudHidden === 'function') {
      try {
        setHudHidden(false)
      } catch {
        // 恢复 HUD 失败时不再重试，避免打断主程序
      }
    }
    hudHiddenByUs = false
    play('select')
    if (document.activeElement && root.contains(document.activeElement)) {
      try {
        document.activeElement.blur()
      } catch {
        // 焦点已失效时忽略
      }
    }
  }

  function isOpen() {
    return !disposed && openFlag
  }

  function downloadBlob(blob) {
    const href = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = href
    link.download = 'CUHKSZ-2026-Postcard.png'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(href), 2500)
  }

  async function savePng() {
    if (disposed || saving) return
    saving = true
    saveBtn.disabled = true
    try {
      await composePromise
      const blob = await canvasToBlob(compositeCanvas)
      downloadBlob(blob)
      showToast('高清明信片已保存 / CUHKSZ-2026-Postcard.png')
      play('confirm')
    } catch {
      try {
        const link = document.createElement('a')
        link.href = compositeCanvas.toDataURL('image/png')
        link.download = 'CUHKSZ-2026-Postcard.png'
        document.body.appendChild(link)
        link.click()
        link.remove()
        showToast('高清明信片已保存 / CUHKSZ-2026-Postcard.png')
        play('confirm')
      } catch {
        showToast('保存失败，请重试')
      }
    } finally {
      saving = false
      saveBtn.disabled = false
    }
  }

  function onKeyDown(event) {
    if (!isOpen()) return
    if (event.code === 'KeyS') {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation?.()
      if (!event.repeat) savePng()
      return
    }
    if (event.code !== 'Escape' && event.code !== 'Space') return
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation?.()
    if (!event.repeat) close()
  }

  function onRootClick(event) {
    if (!isOpen()) return
    event.stopPropagation()
    const button = event.target.closest?.('[data-postcard-action]')
    if (!button || !root.contains(button)) return
    if (button.dataset.postcardAction === 'save') savePng()
    else if (button.dataset.postcardAction === 'close') close()
  }

  function stopBubble(event) {
    if (isOpen()) event.stopPropagation()
  }

  window.addEventListener('keydown', onKeyDown, true)
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'contextmenu']) {
    root.addEventListener(type, stopBubble, { passive: type === 'touchstart' || type === 'wheel' })
  }
  root.addEventListener('click', onRootClick)

  function dispose() {
    if (disposed) return
    close()
    disposed = true
    composeSeq++
    if (toastTimer) clearTimeout(toastTimer)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      previewUrl = ''
    }
    window.removeEventListener('keydown', onKeyDown, true)
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'contextmenu']) {
      root.removeEventListener(type, stopBubble)
    }
    root.removeEventListener('click', onRootClick)
    root.remove()
    style.remove()
  }

  return {
    open,
    close,
    isOpen,
    dispose
  }
}
