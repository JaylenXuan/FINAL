const CHECKIN_STYLES = `
.aie-checkin-hud {
  position: fixed;
  inset: 0;
  z-index: 18;
  pointer-events: none;
  color: #f6f2ea;
  font-family: "Inter", "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .45);
}
.aie-checkin-hud *,
.aie-photo-layer * {
  box-sizing: border-box;
}

/* 右上角地标打卡进度徽章（可点击打开 2×2 校园纪念墙） */
.aie-checkin__badge {
  position: absolute;
  top: 66px;
  right: 24px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-height: 38px;
  padding: 9px 14px;
  border: 1px solid rgba(190, 167, 255, .34);
  border-radius: 12px;
  background: rgba(10, 14, 20, .58);
  box-shadow: 0 14px 36px rgba(0, 0, 0, .3);
  backdrop-filter: blur(10px) saturate(1.15);
  -webkit-backdrop-filter: blur(10px) saturate(1.15);
  color: #f6f2ea;
  font: 650 12px/1 "Inter", "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  letter-spacing: .07em;
  pointer-events: auto;
  cursor: pointer;
  user-select: none;
  transition: transform .18s ease, color .25s ease, border-color .25s ease, box-shadow .25s ease, background .2s ease;
}
.aie-checkin__badge:hover {
  transform: translateY(-1px);
  border-color: rgba(214, 194, 255, .62);
  background: rgba(22, 18, 34, .76);
}
.aie-checkin__badge:active {
  transform: translateY(0) scale(.98);
}
.aie-checkin__badge::before {
  content: "";
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #b9a3ff;
  box-shadow: 0 0 10px rgba(151, 116, 255, .88);
}
.aie-checkin__badge-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 6px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, .18);
  background: rgba(255, 255, 255, .08);
  color: rgba(246, 242, 234, .82);
  font: 600 10px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .04em;
}
.aie-checkin__badge.is-complete {
  color: #ffe9ad;
  border-color: rgba(246, 198, 91, .92);
  background: linear-gradient(125deg, rgba(58, 33, 86, .84), rgba(84, 57, 29, .78));
  box-shadow:
    0 0 0 1px rgba(246, 198, 91, .26),
    0 0 26px rgba(173, 114, 255, .36),
    0 0 34px rgba(246, 198, 91, .32),
    0 14px 36px rgba(0, 0, 0, .34);
}
.aie-checkin__badge.is-complete::before {
  background: #f6c65b;
  box-shadow: 0 0 12px rgba(246, 198, 91, .95), 0 0 20px rgba(169, 116, 255, .75);
}

/* 靠近地标时的交互提示（投影仪后排高对比大字条） */
.aie-checkin__prompt {
  position: absolute;
  left: 50%;
  bottom: 156px;
  max-width: calc(100vw - 36px);
  padding: 11px 22px;
  border: 1px solid rgba(206, 182, 255, .52);
  border-radius: 12px;
  background: rgba(10, 14, 20, .82);
  box-shadow: 0 14px 38px rgba(0, 0, 0, .44);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #f9f5ff;
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: .04em;
  white-space: nowrap;
  opacity: 0;
  transform: translateX(-50%) translateY(8px);
  transition: opacity .16s ease, transform .16s ease;
}
.aie-checkin__prompt.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* 拍照系统与纪念墙独立浮层（挂在 body，不受 setHudHidden 影响） */
.aie-photo-layer {
  position: fixed;
  inset: 0;
  z-index: 88;
  pointer-events: none;
  color: #f6f2ea;
  font-family: "Inter", "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  user-select: none;
}

/* 集齐 4 景庆贺横幅 */
.aie-checkin__celebration {
  position: fixed;
  top: 24px;
  left: 50%;
  z-index: 98;
  padding: 12px 22px;
  border: 1px solid rgba(246, 198, 91, .82);
  border-radius: 13px;
  background: linear-gradient(115deg, rgba(46, 26, 68, .92), rgba(78, 52, 34, .9));
  box-shadow: 0 0 36px rgba(246, 198, 91, .28), 0 0 24px rgba(154, 108, 255, .28), 0 16px 44px rgba(0, 0, 0, .35);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #ffe8aa;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: .06em;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%) translateY(-10px);
  transition: opacity .35s ease, transform .35s ease;
}
.aie-checkin__celebration.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* ======================== 1. 原神风自由运镜取景器 ======================== */
.aie-photo-vf {
  position: fixed;
  inset: 0;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity .2s ease;
}
.aie-photo-vf.is-visible {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.aie-photo-vf__stage {
  position: absolute;
  inset: 0;
  cursor: grab;
  touch-action: none;
}
.aie-photo-vf__stage.is-dragging {
  cursor: grabbing;
}

/* 三分法构图细虚线网格 */
.aie-photo-vf__grid {
  position: absolute;
  inset: 28px;
  pointer-events: none;
  opacity: .56;
}
.aie-photo-vf__grid-line {
  position: absolute;
  background: transparent;
}
.aie-photo-vf__grid-line.v1 {
  left: 33.333%;
  top: 0;
  bottom: 0;
  border-left: 1px dashed rgba(255, 255, 255, .28);
}
.aie-photo-vf__grid-line.v2 {
  left: 66.666%;
  top: 0;
  bottom: 0;
  border-left: 1px dashed rgba(255, 255, 255, .28);
}
.aie-photo-vf__grid-line.h1 {
  top: 33.333%;
  left: 0;
  right: 0;
  border-top: 1px dashed rgba(255, 255, 255, .28);
}
.aie-photo-vf__grid-line.h2 {
  top: 66.666%;
  left: 0;
  right: 0;
  border-top: 1px dashed rgba(255, 255, 255, .28);
}

/* 中心对焦准星 */
.aie-photo-vf__reticle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 24px;
  height: 24px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  opacity: .52;
}
.aie-photo-vf__reticle::before,
.aie-photo-vf__reticle::after {
  content: "";
  position: absolute;
  background: rgba(255, 255, 255, .75);
}
.aie-photo-vf__reticle::before {
  left: 50%;
  top: 4px;
  bottom: 4px;
  width: 1px;
  transform: translateX(-50%);
}
.aie-photo-vf__reticle::after {
  top: 50%;
  left: 4px;
  right: 4px;
  height: 1px;
  transform: translateY(-50%);
}

/* 四角 L 型取景框 */
.aie-photo-vf__corner {
  position: absolute;
  width: 28px;
  height: 28px;
  pointer-events: none;
  border-color: rgba(255, 252, 245, .86);
  border-style: solid;
  border-width: 0;
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, .48));
}
.aie-photo-vf__corner.tl { top: 24px; left: 24px; border-top-width: 2px; border-left-width: 2px; border-top-left-radius: 3px; }
.aie-photo-vf__corner.tr { top: 24px; right: 24px; border-top-width: 2px; border-right-width: 2px; border-top-right-radius: 3px; }
.aie-photo-vf__corner.bl { bottom: 24px; left: 24px; border-bottom-width: 2px; border-left-width: 2px; border-bottom-left-radius: 3px; }
.aie-photo-vf__corner.br { bottom: 24px; right: 24px; border-bottom-width: 2px; border-right-width: 2px; border-bottom-right-radius: 3px; }

/* 顶部模式与焦段胶囊 */
.aie-photo-vf__topbar {
  position: absolute;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 140px);
  pointer-events: none;
}
.aie-photo-vf__pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  border: 1px solid rgba(255, 255, 255, .24);
  border-radius: 999px;
  background: rgba(12, 14, 20, .62);
  box-shadow: 0 10px 30px rgba(0, 0, 0, .28);
  backdrop-filter: blur(12px) saturate(1.15);
  -webkit-backdrop-filter: blur(12px) saturate(1.15);
  color: #f8f5ef;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: .04em;
  white-space: nowrap;
  pointer-events: auto;
}
.aie-photo-vf__pill-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f6c65b;
  box-shadow: 0 0 10px rgba(246, 198, 91, .9);
}
.aie-photo-vf__pill-sub {
  color: rgba(246, 242, 234, .68);
  font-weight: 500;
  font-size: 11.5px;
}
.aie-photo-vf__focal-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 1px solid rgba(235, 210, 144, .36);
  border-radius: 999px;
  background: rgba(16, 16, 26, .66);
  box-shadow: 0 10px 30px rgba(0, 0, 0, .26);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #fce2a4;
  font: 600 12px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .05em;
  cursor: pointer;
  pointer-events: auto;
  transition: background .16s ease, border-color .16s ease, transform .14s ease;
}
.aie-photo-vf__focal-btn:hover {
  background: rgba(34, 26, 48, .82);
  border-color: rgba(246, 198, 91, .75);
  transform: translateY(-1px);
}

/* 左上角极简退出按钮 */
.aie-photo-vf__exit {
  position: absolute;
  top: 22px;
  left: 34px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border: 1px solid rgba(255, 255, 255, .22);
  border-radius: 999px;
  background: rgba(12, 14, 20, .58);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: rgba(248, 245, 239, .92);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .04em;
  cursor: pointer;
  pointer-events: auto;
  transition: background .16s ease, border-color .16s ease, transform .14s ease;
}
.aie-photo-vf__exit:hover {
  background: rgba(28, 26, 38, .82);
  border-color: rgba(255, 255, 255, .45);
  transform: translateY(-1px);
}
@media (max-width: 780px) {
  .aie-photo-vf__topbar {
    top: 66px;
    max-width: calc(100vw - 40px);
  }
}

/* 右侧 3 个一键开关按钮 */
.aie-photo-vf__controls {
  position: absolute;
  right: 34px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 12px;
  pointer-events: auto;
}
.aie-photo-vf__toggle {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 168px;
  padding: 11px 15px;
  border: 1px solid rgba(255, 255, 255, .22);
  border-radius: 14px;
  background: rgba(11, 14, 22, .64);
  box-shadow: 0 12px 32px rgba(0, 0, 0, .3);
  backdrop-filter: blur(12px) saturate(1.15);
  -webkit-backdrop-filter: blur(12px) saturate(1.15);
  color: #f4f0e8;
  text-align: left;
  cursor: pointer;
  transition: background .18s ease, border-color .18s ease, transform .14s ease, box-shadow .18s ease;
}
.aie-photo-vf__toggle:hover {
  background: rgba(24, 24, 38, .82);
  border-color: rgba(226, 204, 255, .52);
  transform: translateX(-2px);
}
.aie-photo-vf__toggle.is-active {
  border-color: rgba(246, 198, 91, .86);
  background: linear-gradient(135deg, rgba(64, 36, 94, .82), rgba(44, 32, 24, .78));
  box-shadow: 0 0 22px rgba(246, 198, 91, .2), 0 12px 30px rgba(0, 0, 0, .32);
}
.aie-photo-vf__toggle-ico {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: rgba(255, 255, 255, .1);
  color: #f6f2ea;
}
.aie-photo-vf__toggle.is-active .aie-photo-vf__toggle-ico {
  background: rgba(246, 198, 91, .22);
  color: #ffe39b;
}
.aie-photo-vf__toggle-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.aie-photo-vf__toggle-label {
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: .03em;
  line-height: 1.2;
}
.aie-photo-vf__toggle-state {
  font-size: 10.5px;
  color: rgba(246, 242, 234, .66);
  line-height: 1.2;
  white-space: nowrap;
}
.aie-photo-vf__toggle.is-active .aie-photo-vf__toggle-state {
  color: #ffe5a3;
}

/* 底部白色圆形快门与极简键位提示 */
.aie-photo-vf__bottom {
  position: absolute;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  pointer-events: none;
}
.aie-photo-vf__shutter {
  position: relative;
  width: 74px;
  height: 74px;
  padding: 0;
  border: 3px solid rgba(255, 255, 255, .94);
  border-radius: 50%;
  background: rgba(14, 16, 22, .36);
  box-shadow: 0 0 0 4px rgba(10, 12, 18, .35), 0 12px 34px rgba(0, 0, 0, .42);
  cursor: pointer;
  pointer-events: auto;
  display: grid;
  place-items: center;
  transition: transform .14s ease, box-shadow .18s ease, border-color .18s ease;
}
.aie-photo-vf__shutter::after {
  content: "";
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: inset 0 -2px 5px rgba(0, 0, 0, .14);
  transition: transform .12s ease, background .15s ease;
}
.aie-photo-vf__shutter:hover {
  transform: scale(1.05);
  border-color: #ffe9ad;
  box-shadow: 0 0 0 5px rgba(246, 198, 91, .22), 0 14px 38px rgba(0, 0, 0, .48);
}
.aie-photo-vf__shutter:active {
  transform: scale(.94);
}
.aie-photo-vf__shutter:active::after {
  transform: scale(.9);
  background: #f3ece0;
}
.aie-photo-vf__hints {
  padding: 7px 16px;
  border: 1px solid rgba(255, 255, 255, .14);
  border-radius: 999px;
  background: rgba(10, 12, 18, .58);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: rgba(246, 242, 234, .82);
  font-size: 11.5px;
  letter-spacing: .04em;
  white-space: nowrap;
}

/* ======================== 2. 白屏快门闪光动效 ======================== */
.aie-photo-flash {
  position: fixed;
  inset: 0;
  z-index: 95;
  background: #ffffff;
  opacity: 0;
  pointer-events: none;
}
.aie-photo-flash.is-flashing {
  animation: aiePhotoFlash .36s cubic-bezier(.16, 1, .3, 1) forwards;
}
@keyframes aiePhotoFlash {
  0% { opacity: 0; }
  16% { opacity: .94; }
  100% { opacity: 0; }
}

/* ======================== 3. 全屏暗幕大尺寸相框成片预览 ======================== */
.aie-photo-preview {
  position: fixed;
  inset: 0;
  z-index: 92;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding: 24px 20px;
  background: radial-gradient(circle at 50% 42%, rgba(28, 22, 42, .84), rgba(7, 9, 14, .92));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity .26s ease;
}
.aie-photo-preview.is-visible {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.aie-photo-frame {
  position: relative;
  width: min(82vw, 1080px);
  max-height: calc(100vh - 116px);
  display: flex;
  flex-direction: column;
  transform: translateY(14px) scale(.96);
  opacity: 0;
  transition: transform .36s cubic-bezier(.2, .85, .24, 1), opacity .3s ease;
}
.aie-photo-preview.is-visible .aie-photo-frame {
  transform: translateY(0) scale(1);
  opacity: 1;
}

.aie-photo-frame__img-wrap {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: #121018;
  display: flex;
  align-items: center;
  justify-content: center;
}
.aie-photo-frame__img {
  display: block;
  width: 100%;
  max-height: min(62vh, 660px);
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.aie-photo-frame__fallback {
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: min(62vh, 660px);
  display: grid;
  place-items: center;
  color: rgba(255, 255, 255, .55);
  font: 600 13px/1.4 ui-monospace, monospace;
  letter-spacing: .16em;
}
.aie-photo-frame__cinema-top {
  display: none;
}
.aie-photo-frame__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}
.aie-photo-frame__titles {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aie-photo-frame__title-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.aie-photo-frame__title {
  font-size: clamp(19px, 2.2vw, 27px);
  font-weight: 750;
  letter-spacing: .04em;
  line-height: 1.2;
}
.aie-photo-frame__seq {
  font: 700 13px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  padding: 3px 9px;
  border-radius: 999px;
  letter-spacing: .06em;
}
.aie-photo-frame__subtitle {
  font-size: 13px;
  line-height: 1.35;
  letter-spacing: .03em;
}
.aie-photo-frame__right {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: 0 0 auto;
}
.aie-photo-frame__meta {
  text-align: right;
  font: 600 11.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .05em;
}

/* 港中大（深圳）紫金纪念邮戳 */
.aie-photo-stamp {
  width: 66px;
  height: 66px;
  flex: 0 0 auto;
  border-radius: 50%;
  border: 2px solid currentColor;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  transform: rotate(-10deg);
  position: relative;
  opacity: .92;
}
.aie-photo-stamp::before {
  content: "";
  position: absolute;
  inset: 4px;
  border-radius: 50%;
  border: 1px dashed currentColor;
  opacity: .72;
}
.aie-photo-stamp__en {
  font: 800 9px/1.1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .12em;
}
.aie-photo-stamp__zh {
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: .04em;
  margin-top: 2px;
}

/* 皮肤 1：经典拍立得白边 */
.aie-photo-frame.style-polaroid {
  padding: 18px 18px 20px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, .94);
  background: linear-gradient(155deg, #fffefb 0%, #f5f0e5 100%);
  box-shadow: 0 32px 90px rgba(0, 0, 0, .62), 0 6px 0 rgba(86, 56, 118, .18);
  color: #2f233b;
}
.aie-photo-frame.style-polaroid .aie-photo-frame__img-wrap {
  border: 1px solid rgba(47, 35, 59, .14);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .06);
}
.aie-photo-frame.style-polaroid .aie-photo-frame__footer {
  margin-top: 16px;
  padding: 0 4px;
}
.aie-photo-frame.style-polaroid .aie-photo-frame__title {
  color: #3d2456;
}
.aie-photo-frame.style-polaroid .aie-photo-frame__seq {
  background: rgba(114, 71, 160, .12);
  color: #6b4396;
  border: 1px solid rgba(114, 71, 160, .24);
}
.aie-photo-frame.style-polaroid .aie-photo-frame__subtitle {
  color: rgba(47, 35, 59, .72);
}
.aie-photo-frame.style-polaroid .aie-photo-frame__meta {
  color: rgba(47, 35, 59, .62);
}
.aie-photo-frame.style-polaroid .aie-photo-stamp {
  color: #6f429c;
  background: radial-gradient(circle, rgba(246, 198, 91, .16), transparent 70%);
}

/* 皮肤 2：港中大紫金明信片 */
.aie-photo-frame.style-cuhksz {
  padding: 20px 22px 20px;
  border-radius: 12px;
  border: 1.5px solid rgba(236, 194, 102, .74);
  background: linear-gradient(145deg, #2d1844 0%, #1c102d 58%, #261735 100%);
  box-shadow:
    0 0 0 5px rgba(32, 18, 49, .88),
    0 0 0 6px rgba(236, 194, 102, .32),
    0 34px 96px rgba(0, 0, 0, .72);
  color: #fbf4e4;
}
.aie-photo-frame.style-cuhksz .aie-photo-frame__img-wrap {
  border-radius: 6px;
  border: 1px solid rgba(236, 194, 102, .48);
  box-shadow: 0 12px 32px rgba(0, 0, 0, .42);
}
.aie-photo-frame.style-cuhksz .aie-photo-frame__footer {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid rgba(236, 194, 102, .26);
}
.aie-photo-frame.style-cuhksz .aie-photo-frame__title {
  color: #f8d889;
}
.aie-photo-frame.style-cuhksz .aie-photo-frame__seq {
  background: rgba(246, 198, 91, .16);
  color: #ffe39c;
  border: 1px solid rgba(246, 198, 91, .46);
}
.aie-photo-frame.style-cuhksz .aie-photo-frame__subtitle {
  color: rgba(235, 224, 248, .82);
}
.aie-photo-frame.style-cuhksz .aie-photo-frame__meta {
  color: rgba(236, 194, 102, .78);
}
.aie-photo-frame.style-cuhksz .aie-photo-stamp {
  color: #f2c764;
  background: radial-gradient(circle, rgba(242, 199, 100, .14), transparent 72%);
}

/* 皮肤 3：电影宽银幕黑边 */
.aie-photo-frame.style-cinema {
  padding: 0;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, .14);
  background: #0a0b0f;
  box-shadow: 0 36px 98px rgba(0, 0, 0, .82);
  color: #f2eee6;
  overflow: hidden;
}
.aie-photo-frame.style-cinema .aie-photo-frame__cinema-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  background: #08090c;
  border-bottom: 1px solid rgba(255, 255, 255, .08);
  color: rgba(242, 238, 230, .56);
  font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .16em;
}
.aie-photo-frame.style-cinema .aie-photo-frame__img {
  max-height: min(56vh, 580px);
  aspect-ratio: 21 / 9;
}
.aie-photo-frame.style-cinema .aie-photo-frame__fallback {
  aspect-ratio: 21 / 9;
  max-height: min(56vh, 580px);
}
.aie-photo-frame.style-cinema .aie-photo-frame__footer {
  padding: 15px 24px 16px;
  background: #08090c;
  border-top: 1px solid rgba(255, 255, 255, .08);
}
.aie-photo-frame.style-cinema .aie-photo-frame__title {
  color: #ffffff;
  font-weight: 650;
  letter-spacing: .1em;
}
.aie-photo-frame.style-cinema .aie-photo-frame__seq {
  background: rgba(255, 255, 255, .08);
  color: #e8c775;
  border: 1px solid rgba(232, 199, 117, .34);
}
.aie-photo-frame.style-cinema .aie-photo-frame__subtitle {
  color: rgba(242, 238, 230, .66);
}
.aie-photo-frame.style-cinema .aie-photo-frame__meta {
  color: rgba(242, 238, 230, .54);
}
.aie-photo-frame.style-cinema .aie-photo-stamp {
  width: 58px;
  height: 58px;
  color: #e5c26c;
}

/* 预览底部操作按钮栏 */
.aie-photo-preview__actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
}
.aie-photo-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 10px 20px;
  border: 1px solid rgba(255, 255, 255, .22);
  border-radius: 12px;
  background: rgba(18, 20, 30, .78);
  color: #f6f2ea;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: .04em;
  cursor: pointer;
  transition: transform .14s ease, background .16s ease, border-color .16s ease, box-shadow .16s ease;
}
.aie-photo-btn:hover {
  transform: translateY(-1px);
  background: rgba(34, 30, 50, .92);
  border-color: rgba(226, 204, 255, .56);
}
.aie-photo-btn:active {
  transform: translateY(0) scale(.98);
}
.aie-photo-btn.is-primary {
  border-color: rgba(246, 198, 91, .86);
  background: linear-gradient(125deg, #5d3689, #8d6431);
  color: #fff6db;
  box-shadow: 0 10px 28px rgba(0, 0, 0, .36), 0 0 20px rgba(246, 198, 91, .2);
}
.aie-photo-btn.is-primary:hover {
  border-color: #ffe399;
  background: linear-gradient(125deg, #6e429e, #a27439);
}
.aie-photo-btn__kbd {
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(255, 255, 255, .14);
  font: 600 11px/1.25 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: rgba(255, 255, 255, .86);
}
.aie-photo-toast {
  position: fixed;
  bottom: 84px;
  left: 50%;
  z-index: 99;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid rgba(246, 198, 91, .64);
  background: rgba(22, 16, 32, .9);
  color: #ffe7a8;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: .04em;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%) translateY(8px);
  transition: opacity .2s ease, transform .2s ease;
}
.aie-photo-toast.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* ======================== 4. 2×2 校园打卡纪念墙 ======================== */
.aie-photo-gallery {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 26px 20px;
  background: radial-gradient(circle at 50% 25%, rgba(36, 22, 56, .84), rgba(8, 10, 16, .92));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity .24s ease;
}
.aie-photo-gallery.is-visible {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.aie-photo-gallery__panel {
  width: min(92vw, 960px);
  max-height: calc(100vh - 52px);
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px 26px 22px;
  border: 1px solid rgba(210, 186, 255, .28);
  border-radius: 18px;
  background: linear-gradient(160deg, rgba(22, 17, 34, .92), rgba(12, 14, 22, .94));
  box-shadow: 0 32px 90px rgba(0, 0, 0, .64);
  overflow: auto;
}
.aie-photo-gallery__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.aie-photo-gallery__heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aie-photo-gallery__title {
  font-size: 20px;
  font-weight: 750;
  letter-spacing: .05em;
  color: #f9efda;
}
.aie-photo-gallery__sub {
  font-size: 12.5px;
  color: rgba(232, 224, 246, .72);
  letter-spacing: .04em;
}
.aie-photo-gallery__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.aie-photo-gallery__card {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, .14);
  background: rgba(255, 255, 255, .04);
  color: #f6f2ea;
  text-align: left;
  transition: transform .18s ease, border-color .18s ease, background .18s ease, box-shadow .18s ease;
}
.aie-photo-gallery__card.is-captured {
  cursor: pointer;
  border-color: rgba(238, 198, 108, .42);
  background: linear-gradient(155deg, rgba(60, 38, 84, .44), rgba(18, 18, 28, .72));
}
.aie-photo-gallery__card.is-captured:hover {
  transform: translateY(-3px);
  border-color: rgba(246, 198, 91, .86);
  box-shadow: 0 16px 36px rgba(0, 0, 0, .42), 0 0 22px rgba(246, 198, 91, .16);
}
.aie-photo-gallery__card.is-empty {
  border-style: dashed;
  border-color: rgba(202, 184, 238, .28);
  background: rgba(16, 18, 28, .48);
}
.aie-photo-gallery__thumb-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 9px;
  overflow: hidden;
  background: rgba(10, 12, 18, .72);
}
.aie-photo-gallery__thumb {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .28s ease;
}
.aie-photo-gallery__card.is-captured:hover .aie-photo-gallery__thumb {
  transform: scale(1.03);
}
.aie-photo-gallery__zoom-hint {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(10, 12, 18, .72);
  border: 1px solid rgba(255, 255, 255, .2);
  color: #fff6de;
  font-size: 11px;
  font-weight: 600;
  opacity: 0;
  transition: opacity .18s ease;
}
.aie-photo-gallery__card.is-captured:hover .aie-photo-gallery__zoom-hint {
  opacity: 1;
}
.aie-photo-gallery__placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: rgba(212, 198, 238, .54);
  font-size: 12px;
  letter-spacing: .06em;
}
.aie-photo-gallery__info {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-top: 11px;
}
.aie-photo-gallery__name {
  font-size: 14.5px;
  font-weight: 700;
  color: #fbf5e8;
  line-height: 1.25;
}
.aie-photo-gallery__desc {
  margin-top: 3px;
  font-size: 11.5px;
  color: rgba(232, 224, 246, .64);
  line-height: 1.3;
}
.aie-photo-gallery__tag {
  flex: 0 0 auto;
  padding: 3px 9px;
  border-radius: 999px;
  font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: .04em;
}
.aie-photo-gallery__tag.is-done {
  background: rgba(246, 198, 91, .16);
  border: 1px solid rgba(246, 198, 91, .48);
  color: #ffe299;
}
.aie-photo-gallery__tag.is-todo {
  background: rgba(255, 255, 255, .06);
  border: 1px solid rgba(255, 255, 255, .14);
  color: rgba(232, 224, 246, .58);
}
.aie-photo-gallery__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, .08);
  font-size: 11.5px;
  color: rgba(232, 224, 246, .62);
}

@media (max-width: 720px) {
  .aie-checkin__badge { top: 62px; right: 12px; }
  .aie-checkin__prompt { bottom: 142px; font-size: 12px; }
  .aie-photo-vf__controls { right: 14px; gap: 8px; }
  .aie-photo-vf__toggle { min-width: 136px; padding: 9px 11px; }
  .aie-photo-vf__hints { max-width: calc(100vw - 24px); white-space: normal; text-align: center; }
  .aie-photo-gallery__grid { grid-template-columns: 1fr; }
  .aie-photo-frame__footer { flex-direction: column; align-items: flex-start; }
  .aie-photo-frame__right { width: 100%; justify-content: space-between; }
  .aie-photo-frame__meta { text-align: left; }
}
@media (prefers-reduced-motion: reduce) {
  .aie-checkin__badge,
  .aie-checkin__prompt,
  .aie-checkin__celebration,
  .aie-photo-vf,
  .aie-photo-preview,
  .aie-photo-frame,
  .aie-photo-gallery {
    transition-duration: .01ms;
  }
}
`

const FRAME_STYLES = [
  { id: 'polaroid', name: '经典拍立得白边' },
  { id: 'cuhksz', name: '港中大紫金明信片' },
  { id: 'cinema', name: '电影宽银幕黑边' }
]

const FOCAL_PRESETS = [
  { mm: 24, fov: 62, label: '24mm' },
  { mm: 35, fov: 50, label: '35mm' },
  { mm: 50, fov: 38, label: '50mm' },
  { mm: 75, fov: 28, label: '75mm' }
]

const MIN_DIST = 2.0
const MAX_DIST = 14.0
const MIN_PITCH = -0.36
const MAX_PITCH = 1.22
const MAX_PAN_RADIUS = 2.8
const MIN_CAM_CLEARANCE = 0.45

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function wrapAngleDiff(target, current) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current))
}

function formatDateStamp(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatCoordinate(value) {
  const num = Number.isFinite(value) ? value : 0
  const rounded = Math.abs(num) < 0.05 ? 0 : num
  return rounded.toFixed(1)
}

function sanitizeFileName(text) {
  return String(text || 'campus')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 48)
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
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

function drawPostalStamp(ctx, cx, cy, radius, strokeColor, fillTint) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.17)

  if (fillTint) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fillStyle = fillTint
    ctx.fill()
  }

  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.stroke()

  ctx.setLineDash([5, 4])
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 0, radius - 7, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  ctx.fillStyle = strokeColor
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText('CUHKSZ', 0, -9)
  ctx.font = '700 13px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('港中大(深圳)', 0, 12)
  ctx.restore()
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

async function composeFramedCanvas(record) {
  const styleId = record.styleId || 'polaroid'
  const canvas = document.createElement('canvas')
  const W = 1600
  let H = 1090
  if (styleId === 'cuhksz') H = 1110
  if (styleId === 'cinema') H = 960
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  let photoImg = null
  if (record.imageDataUrl) {
    try {
      photoImg = await loadImage(record.imageDataUrl)
    } catch {
      photoImg = null
    }
  }

  const fontSans = '"PingFang SC", "Microsoft YaHei", "Inter", sans-serif'
  const fontMono = 'ui-monospace, SFMono-Regular, Menlo, monospace'

  if (styleId === 'polaroid') {
    const bg = ctx.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#fffefb')
    bg.addColorStop(1, '#f2ecdf')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    ctx.strokeStyle = 'rgba(72, 46, 98, 0.14)'
    ctx.lineWidth = 4
    ctx.strokeRect(2, 2, W - 4, H - 4)

    const pad = 42
    const pw = W - pad * 2
    const ph = Math.round(pw * 9 / 16)
    ctx.fillStyle = '#15121c'
    ctx.fillRect(pad, pad, pw, ph)
    if (photoImg) {
      drawCoverImage(ctx, photoImg, pad, pad, pw, ph)
    }
    ctx.strokeStyle = 'rgba(47, 35, 59, 0.16)'
    ctx.lineWidth = 2
    ctx.strokeRect(pad, pad, pw, ph)

    const footY = pad + ph + 54
    ctx.fillStyle = '#3d2456'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `700 44px ${fontSans}`
    ctx.fillText(record.title, pad + 6, footY)

    const titleW = ctx.measureText(record.title).width
    const seqText = record.sequenceText || '自由拍'
    ctx.font = `700 22px ${fontMono}`
    const seqW = ctx.measureText(seqText).width + 28
    const seqX = Math.min(pad + 26 + titleW, W - 420)
    drawRoundedRect(ctx, seqX, footY - 32, seqW, 34, 17)
    ctx.fillStyle = 'rgba(114, 71, 160, 0.12)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(114, 71, 160, 0.3)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#6b4396'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(seqText, seqX + seqW / 2, footY - 14)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = 'rgba(47, 35, 59, 0.72)'
    ctx.font = `500 24px ${fontSans}`
    ctx.fillText(record.subtitle || '', pad + 6, footY + 42)

    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(47, 35, 59, 0.62)'
    ctx.font = `600 21px ${fontMono}`
    ctx.fillText(record.dateText || '', W - pad - 156, footY - 8)
    ctx.fillText(record.coordText || 'CUHKSZ', W - pad - 156, footY + 26)

    drawPostalStamp(ctx, W - pad - 72, footY + 6, 56, '#6f429c', 'rgba(246, 198, 91, 0.16)')
  } else if (styleId === 'cuhksz') {
    const bg = ctx.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#2e1947')
    bg.addColorStop(0.55, '#1b0f2c')
    bg.addColorStop(1, '#261737')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    ctx.strokeStyle = 'rgba(236, 194, 102, 0.78)'
    ctx.lineWidth = 4
    drawRoundedRect(ctx, 16, 16, W - 32, H - 32, 18)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(236, 194, 102, 0.28)'
    ctx.lineWidth = 1.5
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 12)
    ctx.stroke()

    const padX = 52
    const padY = 48
    const pw = W - padX * 2
    const ph = Math.round(pw * 9 / 16)
    ctx.save()
    drawRoundedRect(ctx, padX, padY, pw, ph, 10)
    ctx.clip()
    ctx.fillStyle = '#120d1a'
    ctx.fillRect(padX, padY, pw, ph)
    if (photoImg) {
      drawCoverImage(ctx, photoImg, padX, padY, pw, ph)
    }
    ctx.restore()

    ctx.strokeStyle = 'rgba(236, 194, 102, 0.5)'
    ctx.lineWidth = 2
    drawRoundedRect(ctx, padX, padY, pw, ph, 10)
    ctx.stroke()

    const ruleY = padY + ph + 28
    ctx.strokeStyle = 'rgba(236, 194, 102, 0.28)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(padX, ruleY)
    ctx.lineTo(W - padX, ruleY)
    ctx.stroke()

    const footY = ruleY + 56
    ctx.fillStyle = '#f8d889'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `700 44px ${fontSans}`
    ctx.fillText(record.title, padX + 4, footY)

    const titleW = ctx.measureText(record.title).width
    const seqText = record.sequenceText || '自由拍'
    ctx.font = `700 22px ${fontMono}`
    const seqW = ctx.measureText(seqText).width + 28
    const seqX = Math.min(padX + 24 + titleW, W - 430)
    drawRoundedRect(ctx, seqX, footY - 32, seqW, 34, 17)
    ctx.fillStyle = 'rgba(246, 198, 91, 0.16)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(246, 198, 91, 0.48)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#ffe39c'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(seqText, seqX + seqW / 2, footY - 14)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = 'rgba(235, 224, 248, 0.84)'
    ctx.font = `500 24px ${fontSans}`
    ctx.fillText(record.subtitle || '', padX + 4, footY + 42)

    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(236, 194, 102, 0.84)'
    ctx.font = `600 21px ${fontMono}`
    ctx.fillText(record.dateText || '', W - padX - 154, footY - 6)
    ctx.fillText(record.coordText || 'CUHKSZ', W - padX - 154, footY + 28)

    drawPostalStamp(ctx, W - padX - 70, footY + 8, 56, '#f2c764', 'rgba(242, 199, 100, 0.14)')
  } else {
    ctx.fillStyle = '#090a0e'
    ctx.fillRect(0, 0, W, H)

    const topBarH = 74
    const pw = W
    const ph = Math.round(W * 9 / 21)
    ctx.fillStyle = '#07080b'
    ctx.fillRect(0, 0, W, topBarH)

    ctx.fillStyle = 'rgba(242, 238, 230, 0.56)'
    ctx.font = `600 18px ${fontMono}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('CUHKSZ CINEMA ARCHIVE / 35MM', 44, topBarH / 2)
    ctx.textAlign = 'right'
    ctx.fillText(`${record.focalText || '35mm'} / ${record.dateText || ''}`, W - 44, topBarH / 2)

    ctx.fillStyle = '#121318'
    ctx.fillRect(0, topBarH, pw, ph)
    if (photoImg) {
      drawCoverImage(ctx, photoImg, 0, topBarH, pw, ph)
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, topBarH)
    ctx.lineTo(W, topBarH)
    ctx.moveTo(0, topBarH + ph)
    ctx.lineTo(W, topBarH + ph)
    ctx.stroke()

    const footTop = topBarH + ph
    const footY = footTop + 82
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `600 40px ${fontSans}`
    ctx.fillText(record.title, 48, footY)

    const titleW = ctx.measureText(record.title).width
    const seqText = record.sequenceText || '自由拍'
    ctx.font = `700 20px ${fontMono}`
    const seqW = ctx.measureText(seqText).width + 26
    const seqX = Math.min(72 + titleW, W - 430)
    drawRoundedRect(ctx, seqX, footY - 29, seqW, 32, 16)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(232, 199, 117, 0.42)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#e8c775'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(seqText, seqX + seqW / 2, footY - 13)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = 'rgba(242, 238, 230, 0.66)'
    ctx.font = `400 23px ${fontSans}`
    ctx.fillText(record.subtitle || '', 48, footY + 40)

    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(242, 238, 230, 0.56)'
    ctx.font = `600 20px ${fontMono}`
    ctx.fillText(record.dateText || '', W - 188, footY - 6)
    ctx.fillText(record.coordText || 'CUHKSZ', W - 188, footY + 28)

    drawPostalStamp(ctx, W - 104, footTop + 94, 50, '#e5c26c', 'rgba(229, 194, 108, 0.1)')
  }

  return canvas
}

/**
 * 校园自由运镜拍照系统 + 全屏相框预览 + 2×2 校园打卡纪念墙。
 * 兼容 main.js 的全部钩子，独立 DOM 层管理避免受 HUD 隐藏影响。
 */
export function createCheckinSystem({
  spots = [],
  player,
  ui,
  audio,
  camera,
  rig,
  scene,
  renderer,
  heightAt,
  setHudHidden,
  captureFrame,
  hasBlockingPrompt,
  onAllComplete,
  onOpenPostcard
}) {
  const entries = Array.from(spots || [], (spot, index) => {
    const pos = spot.pos || spot.position || spot
    return {
      source: spot,
      index,
      id: spot.id || `checkin_${index + 1}`,
      title: spot.title || spot.label || '校园地标',
      subtitle: spot.subtitle || spot.desc || '香港中文大学（深圳）校园地标',
      x: Number(pos?.x),
      z: Number(pos?.z),
      radius: Number.isFinite(spot.radius) && spot.radius > 0 ? spot.radius : 4
    }
  }).filter((spot) => Number.isFinite(spot.x) && Number.isFinite(spot.z))

  const total = entries.length
  const checked = new Set()
  const landmarkPhotos = new Map() // spot.index -> PhotoRecord
  const landmarkOrder = new Map() // spot.index -> 1..total discovery sequence

  const hudHost = ui?.promptEl?.parentElement || document.getElementById('hud') || document.body
  const style = document.createElement('style')
  style.dataset.aieCheckin = ''
  style.textContent = CHECKIN_STYLES
  document.head.appendChild(style)

  // HUD 层（会随 setHudHidden 一起隐藏）
  const hudRoot = document.createElement('div')
  hudRoot.className = 'aie-checkin-hud'
  hudRoot.innerHTML = `
    <button type="button" class="aie-checkin__badge" data-checkin-badge-btn title="点击打开 2×2 校园打卡纪念墙 (快捷键 G)">
      <span data-checkin-badge></span>
      <span class="aie-checkin__badge-kbd">G</span>
    </button>
    <div class="aie-checkin__prompt" data-checkin-prompt></div>
  `
  hudHost.appendChild(hudRoot)

  // 独立浮层（挂在 document.body，拍照定格与纪念墙常驻可见）
  const overlayRoot = document.createElement('div')
  overlayRoot.className = 'aie-photo-layer'
  overlayRoot.innerHTML = `
    <div class="aie-checkin__celebration" data-celebration role="status" aria-live="polite">港中深下园四景打卡完成！按 G 查看 2×2 校园纪念墙</div>

    <div class="aie-photo-vf" data-vf>
      <div class="aie-photo-vf__stage" data-vf-stage></div>
      <div class="aie-photo-vf__grid" aria-hidden="true">
        <div class="aie-photo-vf__grid-line v1"></div>
        <div class="aie-photo-vf__grid-line v2"></div>
        <div class="aie-photo-vf__grid-line h1"></div>
        <div class="aie-photo-vf__grid-line h2"></div>
      </div>
      <div class="aie-photo-vf__reticle" aria-hidden="true"></div>
      <div class="aie-photo-vf__corner tl" aria-hidden="true"></div>
      <div class="aie-photo-vf__corner tr" aria-hidden="true"></div>
      <div class="aie-photo-vf__corner bl" aria-hidden="true"></div>
      <div class="aie-photo-vf__corner br" aria-hidden="true"></div>

      <button type="button" class="aie-photo-vf__exit" data-vf-exit data-photo-control>退出 Esc</button>

      <div class="aie-photo-vf__topbar">
        <div class="aie-photo-vf__pill" data-photo-control>
          <span class="aie-photo-vf__pill-dot"></span>
          <span data-vf-mode>地标打卡</span>
          <span class="aie-photo-vf__pill-sub" data-vf-title></span>
        </div>
        <button type="button" class="aie-photo-vf__focal-btn" data-vf-focal data-photo-control title="点击切换焦段">35mm / 5.2m</button>
      </div>

      <div class="aie-photo-vf__controls" data-photo-control>
        <button type="button" class="aie-photo-vf__toggle" data-toggle-face>
          <span class="aie-photo-vf__toggle-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="8" r="4"></circle>
              <path d="M5 20a7 7 0 0 1 14 0"></path>
            </svg>
          </span>
          <span class="aie-photo-vf__toggle-body">
            <span class="aie-photo-vf__toggle-label">面向镜头</span>
            <span class="aie-photo-vf__toggle-state" data-face-state>关闭</span>
          </span>
        </button>
        <button type="button" class="aie-photo-vf__toggle" data-toggle-hide>
          <span class="aie-photo-vf__toggle-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
          </span>
          <span class="aie-photo-vf__toggle-body">
            <span class="aie-photo-vf__toggle-label">隐藏主角</span>
            <span class="aie-photo-vf__toggle-state" data-hide-state>显示中</span>
          </span>
        </button>
        <button type="button" class="aie-photo-vf__toggle" data-toggle-style>
          <span class="aie-photo-vf__toggle-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="2"></rect>
              <path d="M3 15l5-4 4 3 4-3 5 4"></path>
            </svg>
          </span>
          <span class="aie-photo-vf__toggle-body">
            <span class="aie-photo-vf__toggle-label">相框样式</span>
            <span class="aie-photo-vf__toggle-state" data-style-state>经典拍立得白边</span>
          </span>
        </button>
      </div>

      <div class="aie-photo-vf__bottom">
        <button type="button" class="aie-photo-vf__shutter" data-vf-shutter data-photo-control aria-label="按下快门拍照 (Space / Enter)" title="拍照 (Space / Enter)"></button>
        <div class="aie-photo-vf__hints">左键拖拽 旋转视角 / 滚轮 缩放距离 / WASD 微调构图 / Space 快门 / Esc 退出</div>
      </div>
    </div>

    <div class="aie-photo-flash" data-flash aria-hidden="true"></div>

    <div class="aie-photo-preview" data-preview role="dialog" aria-modal="true" aria-label="成片相框预览">
      <figure class="aie-photo-frame style-polaroid" data-preview-frame>
        <div class="aie-photo-frame__cinema-top">
          <span>CUHKSZ CINEMA ARCHIVE / 35MM</span>
          <span data-preview-cinema-meta></span>
        </div>
        <div class="aie-photo-frame__img-wrap" data-preview-photo-host></div>
        <figcaption class="aie-photo-frame__footer">
          <div class="aie-photo-frame__titles">
            <div class="aie-photo-frame__title-row">
              <span class="aie-photo-frame__title" data-preview-title></span>
              <span class="aie-photo-frame__seq" data-preview-seq></span>
            </div>
            <div class="aie-photo-frame__subtitle" data-preview-subtitle></div>
          </div>
          <div class="aie-photo-frame__right">
            <div class="aie-photo-frame__meta">
              <div data-preview-date></div>
              <div data-preview-coord></div>
            </div>
            <div class="aie-photo-stamp" aria-hidden="true">
              <span class="aie-photo-stamp__en">CUHKSZ</span>
              <span class="aie-photo-stamp__zh">港中大(深圳)</span>
            </div>
          </div>
        </figcaption>
      </figure>
      <div class="aie-photo-preview__actions">
        <button type="button" class="aie-photo-btn is-primary" data-act-continue>
          <span data-act-continue-label>继续探索</span>
          <span class="aie-photo-btn__kbd">Space / Esc</span>
        </button>
        <button type="button" class="aie-photo-btn" data-act-retake>
          <span>重拍</span>
          <span class="aie-photo-btn__kbd">R</span>
        </button>
        <button type="button" class="aie-photo-btn" data-act-save>
          <span>保存 PNG</span>
          <span class="aie-photo-btn__kbd">S</span>
        </button>
      </div>
    </div>

    <div class="aie-photo-gallery" data-gallery role="dialog" aria-modal="true" aria-label="校园打卡纪念墙">
      <div class="aie-photo-gallery__panel" data-gallery-panel>
        <div class="aie-photo-gallery__head">
          <div class="aie-photo-gallery__heading">
            <div class="aie-photo-gallery__title">港中大（深圳）校园打卡纪念墙</div>
            <div class="aie-photo-gallery__sub" data-gallery-sub></div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="aie-photo-btn is-primary" data-gallery-postcard>
              <span>生成毕业明信片</span>
            </button>
            <button type="button" class="aie-photo-btn" data-gallery-close>
              <span>关闭</span>
              <span class="aie-photo-btn__kbd">Esc / G</span>
            </button>
          </div>
        </div>
        <div class="aie-photo-gallery__grid" data-gallery-grid></div>
        <div class="aie-photo-gallery__foot">
          <span>点击已打卡照片可放大欣赏并保存 PNG / 室外任意位置按 P 可自由取景拍照</span>
          <span>CUHKSZ CAMPUS ARCHIVE</span>
        </div>
      </div>
    </div>

    <div class="aie-photo-toast" data-toast role="status" aria-live="polite"></div>
  `
  document.body.appendChild(overlayRoot)

  // DOM 引用
  const badgeBtn = hudRoot.querySelector('[data-checkin-badge-btn]')
  const badgeText = hudRoot.querySelector('[data-checkin-badge]')
  const promptEl = hudRoot.querySelector('[data-checkin-prompt]')

  const celebrationEl = overlayRoot.querySelector('[data-celebration]')
  const vfEl = overlayRoot.querySelector('[data-vf]')
  const vfStage = overlayRoot.querySelector('[data-vf-stage]')
  const vfExitBtn = overlayRoot.querySelector('[data-vf-exit]')
  const vfModeEl = overlayRoot.querySelector('[data-vf-mode]')
  const vfTitleEl = overlayRoot.querySelector('[data-vf-title]')
  const vfFocalBtn = overlayRoot.querySelector('[data-vf-focal]')
  const toggleFaceBtn = overlayRoot.querySelector('[data-toggle-face]')
  const toggleHideBtn = overlayRoot.querySelector('[data-toggle-hide]')
  const toggleStyleBtn = overlayRoot.querySelector('[data-toggle-style]')
  const faceStateEl = overlayRoot.querySelector('[data-face-state]')
  const hideStateEl = overlayRoot.querySelector('[data-hide-state]')
  const styleStateEl = overlayRoot.querySelector('[data-style-state]')
  const shutterBtn = overlayRoot.querySelector('[data-vf-shutter]')

  const flashEl = overlayRoot.querySelector('[data-flash]')
  const previewEl = overlayRoot.querySelector('[data-preview]')
  const previewFrame = overlayRoot.querySelector('[data-preview-frame]')
  const previewCinemaMeta = overlayRoot.querySelector('[data-preview-cinema-meta]')
  const previewPhotoHost = overlayRoot.querySelector('[data-preview-photo-host]')
  const previewTitleEl = overlayRoot.querySelector('[data-preview-title]')
  const previewSeqEl = overlayRoot.querySelector('[data-preview-seq]')
  const previewSubtitleEl = overlayRoot.querySelector('[data-preview-subtitle]')
  const previewDateEl = overlayRoot.querySelector('[data-preview-date]')
  const previewCoordEl = overlayRoot.querySelector('[data-preview-coord]')
  const actContinueBtn = overlayRoot.querySelector('[data-act-continue]')
  const actContinueLabel = overlayRoot.querySelector('[data-act-continue-label]')
  const actRetakeBtn = overlayRoot.querySelector('[data-act-retake]')
  const actSaveBtn = overlayRoot.querySelector('[data-act-save]')

  const galleryEl = overlayRoot.querySelector('[data-gallery]')
  const galleryPanel = overlayRoot.querySelector('[data-gallery-panel]')
  const gallerySubEl = overlayRoot.querySelector('[data-gallery-sub]')
  const galleryGridEl = overlayRoot.querySelector('[data-gallery-grid]')
  const galleryPostcardBtn = overlayRoot.querySelector('[data-gallery-postcard]')
  const galleryCloseBtn = overlayRoot.querySelector('[data-gallery-close]')
  const toastEl = overlayRoot.querySelector('[data-toast]')

  // 核心状态
  let disposed = false
  let mode = 'idle' // 'idle' | 'viewfinder' | 'preview'
  let galleryOpen = false
  let previewFromGallery = false
  let activeContext = null // { isLandmark, spot, title, subtitle }
  let currentPreviewRecord = null
  let capturing = false
  let savingPng = false

  // 拍照选项与运镜状态
  let faceCamera = false
  let playerHidden = false
  let frameStyleIndex = 0
  let focalIndex = 1 // 默认 35mm (50 deg)

  let savedFov = 50
  let savedPlayerRotY = 0
  let photoYaw = 0
  let photoPitch = 0.22
  let photoDist = 5.2
  let targetYaw = 0
  let targetPitch = 0.22
  let targetDist = 5.2
  let photoFov = 50
  let targetFov = 50
  let panOffset = { x: 0, y: 0, z: 0 }
  let targetPan = { x: 0, y: 0, z: 0 }

  // 拖拽与按键
  let dragging = false
  let dragPointerId = null
  let lastPointerX = 0
  let lastPointerY = 0
  const photoKeys = new Set()

  // 提示 / 庆贺 / 防重入冷却
  let promptKey = ''
  let celebrationLeft = 0
  let pendingCelebration = false
  let toastTimer = null
  let flashTimer = null
  let reopenGuardUntil = 0
  let ownedAudioContext = null

  function nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now()
  }

  function releasePointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock()
      } catch {
        // 忽略指针锁退出异常
      }
    }
  }

  function blocked() {
    if (typeof hasBlockingPrompt !== 'function') return false
    try {
      return !!hasBlockingPrompt()
    } catch {
      return true
    }
  }

  function hasModalOverlay() {
    return Boolean(document.querySelector('#intro.show, #classq.show'))
  }

  function showToast(message) {
    if (!toastEl) return
    toastEl.textContent = message
    toastEl.classList.add('is-visible')
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible')
      toastTimer = null
    }, 1800)
  }

  function triggerCelebration() {
    celebrationLeft = 4.6
    celebrationEl.classList.add('is-visible')
  }

  function nearbySpot() {
    if (disposed || !player || player.zone !== 'outdoor' || !player.pos) return null
    let nearestUnchecked = null
    let nearestUncheckedDist = Infinity
    let nearestAny = null
    let nearestAnyDist = Infinity
    for (const spot of entries) {
      const dx = player.pos.x - spot.x
      const dz = player.pos.z - spot.z
      const d2 = dx * dx + dz * dz
      if (d2 >= spot.radius * spot.radius) continue
      if (!checked.has(spot.index) && d2 < nearestUncheckedDist) {
        nearestUnchecked = spot
        nearestUncheckedDist = d2
      }
      if (d2 < nearestAnyDist) {
        nearestAny = spot
        nearestAnyDist = d2
      }
    }
    return nearestUnchecked || nearestAny
  }

  function renderBadge() {
    const done = checked.size
    const complete = total > 0 && done === total
    badgeText.textContent = `地标打卡 ${done}/${total}${complete ? ' ✓' : ''}`
    badgeBtn.classList.toggle('is-complete', complete)
  }

  function hidePrompt() {
    if (!promptKey) return
    promptKey = ''
    promptEl.classList.remove('is-visible')
  }

  function syncViewfinderUi() {
    const styleInfo = FRAME_STYLES[frameStyleIndex] || FRAME_STYLES[0]
    const focal = FOCAL_PRESETS[focalIndex] || FOCAL_PRESETS[1]

    toggleFaceBtn.classList.toggle('is-active', faceCamera)
    faceStateEl.textContent = faceCamera ? '已开启' : '关闭'

    toggleHideBtn.classList.toggle('is-active', playerHidden)
    hideStateEl.textContent = playerHidden ? '已隐藏' : '显示中'

    toggleStyleBtn.classList.toggle('is-active', frameStyleIndex !== 0)
    styleStateEl.textContent = styleInfo.name

    vfFocalBtn.textContent = `${focal.label} / ${photoDist.toFixed(1)}m`
  }

  function playUiClick() {
    try {
      audio?.select?.()
    } catch {
      // 静默忽略音频异常
    }
  }

  function playShutter() {
    try {
      let ctx = audio?.ctx || ownedAudioContext || null
      let destination = audio?.master || null
      if (!ctx && typeof audio?.ensure === 'function') {
        ctx = audio.ensure()
        destination = audio.master
      }
      if (!ctx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return
        ownedAudioContext = new AudioContextClass()
        ctx = ownedAudioContext
      }
      destination = destination || ctx.destination
      if (ctx.state === 'suspended') {
        const resumed = ctx.resume()
        resumed?.catch?.(() => {})
      }

      const now = ctx.currentTime

      // 前帘机械噪点脉冲
      const frameCount = Math.max(1, Math.floor(ctx.sampleRate * 0.085))
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < frameCount; i++) {
        const t = i / frameCount
        const env = Math.pow(1 - t, 2.2)
        samples[i] = (Math.random() * 2 - 1) * env
      }

      const noise = ctx.createBufferSource()
      const bandpass = ctx.createBiquadFilter()
      const noiseGain = ctx.createGain()
      noise.buffer = buffer
      bandpass.type = 'bandpass'
      bandpass.frequency.setValueAtTime(2200, now)
      bandpass.Q.setValueAtTime(1.1, now)
      noiseGain.gain.setValueAtTime(0.26, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085)
      noise.connect(bandpass).connect(noiseGain).connect(destination)
      noise.start(now)
      noise.stop(now + 0.09)
      noise.onended = () => {
        noise.disconnect()
        bandpass.disconnect()
        noiseGain.disconnect()
      }

      // 第一声：清脆快门前帘咔哒
      const click1 = ctx.createOscillator()
      const click1Gain = ctx.createGain()
      click1.type = 'triangle'
      click1.frequency.setValueAtTime(2150, now)
      click1.frequency.exponentialRampToValueAtTime(520, now + 0.036)
      click1Gain.gain.setValueAtTime(0.0001, now)
      click1Gain.gain.exponentialRampToValueAtTime(0.18, now + 0.002)
      click1Gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038)
      click1.connect(click1Gain).connect(destination)
      click1.start(now)
      click1.stop(now + 0.042)
      click1.onended = () => {
        click1.disconnect()
        click1Gain.disconnect()
      }

      // 第二声：52ms 后的机械后帘回弹
      const t2 = now + 0.052
      const click2 = ctx.createOscillator()
      const click2Gain = ctx.createGain()
      click2.type = 'sine'
      click2.frequency.setValueAtTime(1320, t2)
      click2.frequency.exponentialRampToValueAtTime(360, t2 + 0.042)
      click2Gain.gain.setValueAtTime(0.0001, t2)
      click2Gain.gain.exponentialRampToValueAtTime(0.12, t2 + 0.003)
      click2Gain.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.045)
      click2.connect(click2Gain).connect(destination)
      click2.start(t2)
      click2.stop(t2 + 0.05)
      click2.onended = () => {
        click2.disconnect()
        click2Gain.disconnect()
      }
    } catch {
      // 浏览器禁用音频时不打断拍照流程
    }
  }

  function triggerFlash() {
    flashEl.classList.remove('is-flashing')
    void flashEl.offsetWidth
    flashEl.classList.add('is-flashing')
    if (flashTimer) clearTimeout(flashTimer)
    flashTimer = setTimeout(() => {
      flashEl.classList.remove('is-flashing')
      flashTimer = null
    }, 390)
  }

  function initOrbitFromCamera() {
    const px = player?.pos?.x ?? 0
    const py = player?.pos?.y ?? 0
    const pz = player?.pos?.z ?? 0
    const anchorY = py + 1.15

    if (camera?.position) {
      const dx = camera.position.x - px
      const dy = camera.position.y - anchorY
      const dz = camera.position.z - pz
      const dist = Math.hypot(dx, dy, dz)
      photoDist = clamp(dist > 0.2 ? dist : 5.4, MIN_DIST, MAX_DIST)
      photoYaw = dist > 0.2 ? Math.atan2(dx, dz) : (rig?.camYaw ?? player?.yaw ?? 0)
      photoPitch = clamp(dist > 0.2 ? Math.asin(clamp(dy / dist, -0.95, 0.95)) : 0.24, MIN_PITCH, MAX_PITCH)
    } else {
      photoDist = 5.4
      photoYaw = rig?.camYaw ?? player?.yaw ?? 0
      photoPitch = 0.24
    }

    targetDist = photoDist
    targetYaw = photoYaw
    targetPitch = photoPitch
    panOffset = { x: 0, y: 0, z: 0 }
    targetPan = { x: 0, y: 0, z: 0 }

    focalIndex = 1
    photoFov = camera?.fov ?? 50
    targetFov = FOCAL_PRESETS[focalIndex].fov
  }

  function enterPhotoMode(context) {
    if (disposed || mode !== 'idle' || galleryOpen) return false
    if (!player || !player.pos) return false

    savedFov = Number.isFinite(camera?.fov) ? camera.fov : 50
    savedPlayerRotY = player.group ? player.group.rotation.y : (player.yaw ?? 0)

    activeContext = context
    mode = 'viewfinder'
    previewFromGallery = false
    currentPreviewRecord = null
    faceCamera = false
    playerHidden = false
    dragging = false
    dragPointerId = null
    photoKeys.clear()

    hidePrompt()
    releasePointerLock()
    setHudHidden?.(true)

    initOrbitFromCamera()

    vfModeEl.textContent = context.isLandmark ? '地标打卡取景' : '校园自由拍'
    vfTitleEl.textContent = context.title
    syncViewfinderUi()

    previewEl.classList.remove('is-visible')
    vfEl.style.visibility = ''
    vfEl.classList.add('is-visible')
    playUiClick()
    return true
  }

  function exitPhotoMode() {
    if (mode === 'idle') return

    mode = 'idle'
    activeContext = null
    currentPreviewRecord = null
    previewFromGallery = false
    capturing = false
    dragging = false
    dragPointerId = null
    photoKeys.clear()
    vfStage.classList.remove('is-dragging')

    vfEl.classList.remove('is-visible')
    vfEl.style.visibility = ''
    previewEl.classList.remove('is-visible')

    playerHidden = false
    faceCamera = false

    if (player?.group) {
      player.group.rotation.y = savedPlayerRotY
    }
    if (camera) {
      camera.fov = savedFov
      camera.updateProjectionMatrix()
    }

    setHudHidden?.(false)
    reopenGuardUntil = nowMs() + 200

    if (pendingCelebration) {
      pendingCelebration = false
      if (typeof onAllComplete === 'function') {
        onAllComplete(getPhotos())
      } else {
        triggerCelebration()
      }
    }
  }

  function returnToViewfinder() {
    if (mode !== 'preview' || previewFromGallery) return
    mode = 'viewfinder'
    currentPreviewRecord = null
    previewEl.classList.remove('is-visible')
    vfEl.style.visibility = ''
    vfEl.classList.add('is-visible')
    syncViewfinderUi()
    playUiClick()
  }

  function renderPreviewModal(record, fromGallery) {
    currentPreviewRecord = record
    previewFromGallery = !!fromGallery

    previewFrame.classList.remove('style-polaroid', 'style-cuhksz', 'style-cinema')
    previewFrame.classList.add(`style-${record.styleId || 'polaroid'}`)

    previewCinemaMeta.textContent = `${record.focalText || '35mm'} / ${record.dateText || ''}`
    previewTitleEl.textContent = record.title
    previewSeqEl.textContent = record.sequenceText
    previewSubtitleEl.textContent = record.subtitle
    previewDateEl.textContent = record.dateText
    previewCoordEl.textContent = record.coordText

    previewPhotoHost.innerHTML = ''
    if (record.imageDataUrl) {
      const img = document.createElement('img')
      img.className = 'aie-photo-frame__img'
      img.alt = `${record.title} 校园纪念照`
      img.draggable = false
      img.src = record.imageDataUrl
      previewPhotoHost.appendChild(img)
    } else {
      const fallback = document.createElement('div')
      fallback.className = 'aie-photo-frame__fallback'
      fallback.textContent = 'SCREENSHOT UNAVAILABLE'
      previewPhotoHost.appendChild(fallback)
    }

    if (fromGallery) {
      actContinueLabel.textContent = '返回纪念墙'
      actRetakeBtn.style.display = 'none'
    } else {
      actContinueLabel.textContent = '继续探索'
      actRetakeBtn.style.display = ''
    }

    previewEl.classList.add('is-visible')
  }

  function closeGalleryPreview() {
    if (!previewFromGallery) return
    previewFromGallery = false
    currentPreviewRecord = null
    previewEl.classList.remove('is-visible')
    playUiClick()
  }

  function takePhoto() {
    if (disposed || mode !== 'viewfinder' || capturing || !activeContext) return
    capturing = true
    dragging = false
    dragPointerId = null
    photoKeys.clear()
    vfStage.classList.remove('is-dragging')

    // 1. 瞬时隐藏取景器 UI，保证画面无任何 UI 干扰
    vfEl.classList.remove('is-visible')
    vfEl.style.visibility = 'hidden'

    // 同步当前主角显隐状态，避免截图前尚未走到下一帧 render
    if (player?.group) {
      player.group.visible = !playerHidden
    }

    // 2. 抓取纯净 WebGL 画面
    let imageDataUrl = ''
    try {
      const frame = captureFrame?.()
      if (typeof frame === 'string' && frame.startsWith('data:image/')) {
        imageDataUrl = frame
      }
    } catch {
      imageDataUrl = ''
    }

    // 3. 播放闪光动效与清脆机械快门音
    triggerFlash()
    playShutter()

    const styleInfo = FRAME_STYLES[frameStyleIndex] || FRAME_STYLES[0]
    const focal = FOCAL_PRESETS[focalIndex] || FOCAL_PRESETS[1]
    const dateText = formatDateStamp(new Date())

    let sequenceText = '自由拍'
    let spotIndex = null
    let coordX = player?.pos?.x ?? 0
    let coordZ = player?.pos?.z ?? 0

    if (activeContext.isLandmark && activeContext.spot) {
      const spot = activeContext.spot
      spotIndex = spot.index
      coordX = spot.x
      coordZ = spot.z
      const wasComplete = total > 0 && checked.size === total
      if (!checked.has(spot.index)) {
        checked.add(spot.index)
        landmarkOrder.set(spot.index, checked.size)
      }
      const orderNum = landmarkOrder.get(spot.index) || checked.size
      sequenceText = `${orderNum}/${total}`
      renderBadge()
      if (!wasComplete && total > 0 && checked.size === total) {
        pendingCelebration = true
      }
    }

    const record = {
      id: activeContext.isLandmark && activeContext.spot ? activeContext.spot.id : `free_${Date.now()}`,
      isLandmark: !!activeContext.isLandmark,
      spotIndex,
      title: activeContext.title,
      subtitle: activeContext.subtitle,
      sequenceText,
      dateText,
      coordText: `X ${formatCoordinate(coordX)} / Z ${formatCoordinate(coordZ)}`,
      focalText: focal.label,
      styleId: styleInfo.id,
      imageDataUrl
    }

    if (record.isLandmark && spotIndex !== null) {
      landmarkPhotos.set(spotIndex, record)
    }

    mode = 'preview'
    renderPreviewModal(record, false)
    capturing = false
  }

  async function saveCurrentPng() {
    if (!currentPreviewRecord || savingPng) return
    savingPng = true
    try {
      const canvas = await composeFramedCanvas(currentPreviewRecord)
      const fileName = `CUHKSZ-${sanitizeFileName(currentPreviewRecord.title)}-${currentPreviewRecord.dateText || formatDateStamp()}.png`

      const triggerDownload = (href, revokeAfter) => {
        const link = document.createElement('a')
        link.href = href
        link.download = fileName
        document.body.appendChild(link)
        link.click()
        link.remove()
        if (revokeAfter) {
          setTimeout(() => URL.revokeObjectURL(href), 2000)
        }
      }

      if (typeof canvas.toBlob === 'function') {
        await new Promise((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) {
              triggerDownload(URL.createObjectURL(blob), true)
            } else {
              triggerDownload(canvas.toDataURL('image/png'), false)
            }
            resolve()
          }, 'image/png')
        })
      } else {
        triggerDownload(canvas.toDataURL('image/png'), false)
      }
      playUiClick()
      showToast('已保存高清相框成片 PNG')
    } catch {
      showToast('保存 PNG 失败，请重试')
    } finally {
      savingPng = false
    }
  }

  function renderGallery() {
    const done = checked.size
    gallerySubEl.textContent =
      done === total && total > 0
        ? `已集齐全部 ${done}/${total} 处校园核心地标，紫金纪念墙已点亮`
        : `已打卡 ${done}/${total} 处校园核心地标，继续探索点亮全部纪念明信片`

    galleryGridEl.innerHTML = ''
    for (const spot of entries) {
      const record = landmarkPhotos.get(spot.index)
      const captured = Boolean(record)
      const card = document.createElement(captured ? 'button' : 'div')
      if (captured) card.type = 'button'
      card.className = `aie-photo-gallery__card ${captured ? 'is-captured' : 'is-empty'}`

      const thumbWrap = document.createElement('div')
      thumbWrap.className = 'aie-photo-gallery__thumb-wrap'

      if (captured && record.imageDataUrl) {
        const img = document.createElement('img')
        img.className = 'aie-photo-gallery__thumb'
        img.src = record.imageDataUrl
        img.alt = `${spot.title} 打卡照片`
        img.draggable = false
        thumbWrap.appendChild(img)

        const hint = document.createElement('span')
        hint.className = 'aie-photo-gallery__zoom-hint'
        hint.textContent = '点击全屏查看'
        thumbWrap.appendChild(hint)
      } else {
        const placeholder = document.createElement('div')
        placeholder.className = 'aie-photo-gallery__placeholder'
        placeholder.innerHTML = `
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
            <circle cx="12" cy="13" r="4"></circle>
          </svg>
          <span>尚未前往拍摄</span>
        `
        thumbWrap.appendChild(placeholder)
      }

      const info = document.createElement('div')
      info.className = 'aie-photo-gallery__info'
      const textCol = document.createElement('div')
      const nameEl = document.createElement('div')
      nameEl.className = 'aie-photo-gallery__name'
      nameEl.textContent = spot.title
      const descEl = document.createElement('div')
      descEl.className = 'aie-photo-gallery__desc'
      descEl.textContent = spot.subtitle
      textCol.appendChild(nameEl)
      textCol.appendChild(descEl)

      const tag = document.createElement('span')
      tag.className = `aie-photo-gallery__tag ${captured ? 'is-done' : 'is-todo'}`
      tag.textContent = captured ? (record.sequenceText || '已打卡') : '未打卡'

      info.appendChild(textCol)
      info.appendChild(tag)
      card.appendChild(thumbWrap)
      card.appendChild(info)

      if (captured) {
        card.addEventListener('click', () => {
          playUiClick()
          renderPreviewModal(record, true)
        })
      }

      galleryGridEl.appendChild(card)
    }
  }

  function openGallery() {
    if (disposed || galleryOpen || mode !== 'idle') return false
    if (nowMs() < reopenGuardUntil) return false
    if (hasModalOverlay()) return false
    galleryOpen = true
    previewFromGallery = false
    hidePrompt()
    releasePointerLock()
    renderGallery()
    galleryEl.classList.add('is-visible')
    playUiClick()
    return true
  }

  function closeGallery() {
    if (!galleryOpen) return false
    galleryOpen = false
    if (previewFromGallery) {
      previewFromGallery = false
      currentPreviewRecord = null
      previewEl.classList.remove('is-visible')
    }
    galleryEl.classList.remove('is-visible')
    reopenGuardUntil = nowMs() + 200
    playUiClick()
    return true
  }

  function toggleGallery() {
    if (disposed || mode !== 'idle') return false
    return galleryOpen ? closeGallery() : openGallery()
  }

  // ==================== 事件监听（统一记录并在 dispose 清理） ====================
  const cleanups = []
  function on(target, event, handler, options) {
    target.addEventListener(event, handler, options)
    cleanups.push(() => target.removeEventListener(event, handler, options))
  }

  // 防止点击拍照界面上的控件触发底层 input.js 拖拽或抢占焦点导致 Space 双触发
  on(overlayRoot, 'mousedown', (e) => {
    if (mode !== 'idle' || galleryOpen) {
      e.stopPropagation()
    }
  })

  for (const btn of [
    badgeBtn,
    vfExitBtn,
    vfFocalBtn,
    toggleFaceBtn,
    toggleHideBtn,
    toggleStyleBtn,
    shutterBtn,
    actContinueBtn,
    actRetakeBtn,
    actSaveBtn,
    galleryPostcardBtn,
    galleryCloseBtn
  ]) {
    on(btn, 'mousedown', (e) => {
      e.preventDefault()
      e.stopPropagation()
    })
  }

  on(badgeBtn, 'click', (e) => {
    e.stopPropagation()
    toggleGallery()
  })

  on(vfExitBtn, 'click', (e) => {
    e.stopPropagation()
    exitPhotoMode()
  })

  on(vfFocalBtn, 'click', (e) => {
    e.stopPropagation()
    focalIndex = (focalIndex + 1) % FOCAL_PRESETS.length
    targetFov = FOCAL_PRESETS[focalIndex].fov
    syncViewfinderUi()
    playUiClick()
  })

  on(toggleFaceBtn, 'click', (e) => {
    e.stopPropagation()
    faceCamera = !faceCamera
    syncViewfinderUi()
    playUiClick()
  })

  on(toggleHideBtn, 'click', (e) => {
    e.stopPropagation()
    playerHidden = !playerHidden
    if (player?.group) player.group.visible = !playerHidden
    syncViewfinderUi()
    playUiClick()
  })

  on(toggleStyleBtn, 'click', (e) => {
    e.stopPropagation()
    frameStyleIndex = (frameStyleIndex + 1) % FRAME_STYLES.length
    syncViewfinderUi()
    playUiClick()
  })

  on(shutterBtn, 'click', (e) => {
    e.stopPropagation()
    takePhoto()
  })

  on(actContinueBtn, 'click', (e) => {
    e.stopPropagation()
    if (previewFromGallery) closeGalleryPreview()
    else exitPhotoMode()
  })

  on(actRetakeBtn, 'click', (e) => {
    e.stopPropagation()
    returnToViewfinder()
  })

  on(actSaveBtn, 'click', (e) => {
    e.stopPropagation()
    saveCurrentPng()
  })

  on(galleryPostcardBtn, 'click', (e) => {
    e.stopPropagation()
    closeGallery()
    onOpenPostcard?.(getPhotos())
  })

  on(galleryCloseBtn, 'click', (e) => {
    e.stopPropagation()
    closeGallery()
  })

  on(galleryEl, 'click', (e) => {
    if (e.target === galleryEl) closeGallery()
  })

  // 取景器全屏层拖拽旋转视角
  on(vfStage, 'pointerdown', (e) => {
    if (mode !== 'viewfinder' || e.button !== 0) return
    dragging = true
    dragPointerId = e.pointerId
    lastPointerX = e.clientX
    lastPointerY = e.clientY
    vfStage.classList.add('is-dragging')
    try {
      vfStage.setPointerCapture(e.pointerId)
    } catch {
      // 忽略不支持指针捕获的环境
    }
    e.preventDefault()
    e.stopPropagation()
  })

  on(vfStage, 'pointermove', (e) => {
    if (!dragging || mode !== 'viewfinder') return
    if (dragPointerId !== null && e.pointerId !== dragPointerId) return
    const dx = e.clientX - lastPointerX
    const dy = e.clientY - lastPointerY
    lastPointerX = e.clientX
    lastPointerY = e.clientY
    targetYaw -= dx * 0.0052
    targetPitch = clamp(targetPitch + dy * 0.0042, MIN_PITCH, MAX_PITCH)
  })

  function endDrag(e) {
    if (!dragging) return
    if (dragPointerId !== null && e?.pointerId !== undefined && e.pointerId !== dragPointerId) return
    dragging = false
    if (dragPointerId !== null) {
      try {
        vfStage.releasePointerCapture(dragPointerId)
      } catch {
        // 忽略释放异常
      }
    }
    dragPointerId = null
    vfStage.classList.remove('is-dragging')
  }

  on(vfStage, 'pointerup', endDrag)
  on(vfStage, 'pointercancel', endDrag)

  // 取景器滚轮缩放相机距离（2.0m ~ 14.0m）
  on(
    vfEl,
    'wheel',
    (e) => {
      if (mode !== 'viewfinder') return
      e.preventDefault()
      e.stopPropagation()
      const delta = clamp(e.deltaY, -180, 180)
      targetDist = clamp(targetDist + delta * 0.0065, MIN_DIST, MAX_DIST)
    },
    { passive: false }
  )

  // 捕获阶段拦截键盘，防止 Esc / G / Space / R / WASD 泄露给底层 input.js
  on(
    window,
    'keydown',
    (e) => {
      if (disposed) return

      // 纪念墙及其大图预览
      if (galleryOpen) {
        if (previewFromGallery) {
          if (e.code === 'Escape' || e.code === 'Space') {
            e.preventDefault()
            e.stopImmediatePropagation()
            if (!e.repeat) closeGalleryPreview()
            return
          }
          if (e.code === 'KeyS') {
            e.preventDefault()
            e.stopImmediatePropagation()
            if (!e.repeat) saveCurrentPng()
            return
          }
          e.stopImmediatePropagation()
          return
        }
        if (e.code === 'Escape' || e.code === 'KeyG') {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) closeGallery()
          return
        }
        e.stopImmediatePropagation()
        return
      }

      if (mode === 'idle') return

      if (mode === 'viewfinder') {
        if (
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
        ) {
          e.preventDefault()
          e.stopImmediatePropagation()
          photoKeys.add(e.code)
          return
        }
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) takePhoto()
          return
        }
        if (e.code === 'Escape') {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) exitPhotoMode()
          return
        }
        e.stopImmediatePropagation()
        return
      }

      if (mode === 'preview') {
        if (e.code === 'Space' || e.code === 'Escape') {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) exitPhotoMode()
          return
        }
        if (e.code === 'KeyR') {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) returnToViewfinder()
          return
        }
        if (e.code === 'KeyS') {
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!e.repeat) saveCurrentPng()
          return
        }
        e.stopImmediatePropagation()
      }
    },
    true
  )

  on(window, 'keyup', (e) => {
    photoKeys.delete(e.code)
  })

  on(window, 'blur', () => {
    photoKeys.clear()
    endDrag()
  })

  // ==================== 对外核心生命周期方法 ====================
  function update(dt) {
    if (disposed) return
    const delta = Number.isFinite(dt) ? Math.max(0, dt) : 0

    if (mode === 'idle' && !galleryOpen) {
      const spot = nearbySpot()
      if (spot && !blocked()) {
        const isChecked = checked.has(spot.index)
        const key = `${spot.id}:${isChecked ? 1 : 0}`
        if (key !== promptKey) {
          promptKey = key
          promptEl.textContent = isChecked
            ? `按 E 重拍纪念照 - ${spot.title}`
            : `按 E 打卡拍照 - ${spot.title}`
        }
        promptEl.classList.add('is-visible')
      } else {
        hidePrompt()
      }
    } else {
      hidePrompt()
    }

    if (celebrationLeft > 0) {
      celebrationLeft -= delta
      if (celebrationLeft <= 0) {
        celebrationLeft = 0
        celebrationEl.classList.remove('is-visible')
      }
    }
  }

  function updatePhotoCamera(realDt) {
    if (disposed || mode === 'idle' || !camera || !player?.pos) return
    const dt = clamp(Number.isFinite(realDt) ? realDt : 1 / 60, 0, 0.08)

    // 仅在取景器态允许键盘平移构图中心（±2.8m）
    if (mode === 'viewfinder') {
      let forward = 0
      let strafe = 0
      if (photoKeys.has('KeyW') || photoKeys.has('ArrowUp')) forward += 1
      if (photoKeys.has('KeyS') || photoKeys.has('ArrowDown')) forward -= 1
      if (photoKeys.has('KeyD') || photoKeys.has('ArrowRight')) strafe += 1
      if (photoKeys.has('KeyA') || photoKeys.has('ArrowLeft')) strafe -= 1

      if (forward !== 0 || strafe !== 0) {
        const len = Math.hypot(forward, strafe)
        forward /= len
        strafe /= len
        const panSpeed = 3.2
        const fwdX = -Math.sin(photoYaw)
        const fwdZ = -Math.cos(photoYaw)
        const rightX = Math.cos(photoYaw)
        const rightZ = -Math.sin(photoYaw)
        targetPan.x += (fwdX * forward + rightX * strafe) * panSpeed * dt
        targetPan.z += (fwdZ * forward + rightZ * strafe) * panSpeed * dt

        // 限制构图中心偏移在 ±2.8m 范围内
        targetPan.x = clamp(targetPan.x, -MAX_PAN_RADIUS, MAX_PAN_RADIUS)
        targetPan.z = clamp(targetPan.z, -MAX_PAN_RADIUS, MAX_PAN_RADIUS)
        const panLen = Math.hypot(targetPan.x, targetPan.z)
        if (panLen > MAX_PAN_RADIUS) {
          const scale = MAX_PAN_RADIUS / panLen
          targetPan.x *= scale
          targetPan.z *= scale
        }
      }
    }

    // 平滑阻尼插值
    const k = 1 - Math.exp(-14 * dt)
    photoYaw += (targetYaw - photoYaw) * k
    photoPitch += (targetPitch - photoPitch) * k
    photoDist += (targetDist - photoDist) * k
    panOffset.x += (targetPan.x - panOffset.x) * k
    panOffset.y += (targetPan.y - panOffset.y) * k
    panOffset.z += (targetPan.z - panOffset.z) * k

    if (Math.abs(targetFov - photoFov) > 0.02) {
      photoFov += (targetFov - photoFov) * (1 - Math.exp(-10 * dt))
      camera.fov = photoFov
      camera.updateProjectionMatrix()
    }

    const centerX = player.pos.x + panOffset.x
    const centerY = player.pos.y + 1.15 + panOffset.y
    const centerZ = player.pos.z + panOffset.z

    const horiz = photoDist * Math.cos(photoPitch)
    const vert = photoDist * Math.sin(photoPitch)
    const camX = centerX + Math.sin(photoYaw) * horiz
    let camY = centerY + vert
    const camZ = centerZ + Math.cos(photoYaw) * horiz

    // 相机高度钳制，确保永不穿地
    let groundY = Number.isFinite(player.pos.y) ? player.pos.y : 0
    if (typeof heightAt === 'function') {
      const h = heightAt(camX, camZ)
      if (Number.isFinite(h)) groundY = h
    }
    const minY = groundY + MIN_CAM_CLEARANCE
    if (camY < minY) camY = minY

    camera.position.set(camX, camY, camZ)
    camera.lookAt(centerX, centerY, centerZ)

    // 面向镜头：小恶魔龙局部前方为 -Z，rotation.y = atan2(px - cx, pz - cz) 时正脸直视相机
    if (player.group) {
      const desiredRotY = faceCamera
        ? Math.atan2(player.pos.x - camX, player.pos.z - camZ)
        : savedPlayerRotY
      const diff = wrapAngleDiff(desiredRotY, player.group.rotation.y)
      player.group.rotation.y += diff * (1 - Math.exp(-11 * dt))
    }

    if (mode === 'viewfinder') {
      const focal = FOCAL_PRESETS[focalIndex] || FOCAL_PRESETS[1]
      const nextText = `${focal.label} / ${photoDist.toFixed(1)}m`
      if (vfFocalBtn.textContent !== nextText) {
        vfFocalBtn.textContent = nextText
      }
    }
  }

  function tryTrigger() {
    if (disposed || mode !== 'idle' || galleryOpen) return false
    if (nowMs() < reopenGuardUntil) return false
    const spot = nearbySpot()
    if (!spot || blocked()) return false
    return enterPhotoMode({
      isLandmark: true,
      spot,
      title: spot.title,
      subtitle: spot.subtitle
    })
  }

  function openFreePhoto() {
    if (disposed || mode !== 'idle' || galleryOpen) return false
    if (nowMs() < reopenGuardUntil) return false
    if (!player || player.zone !== 'outdoor' || hasModalOverlay()) return false
    return enterPhotoMode({
      isLandmark: false,
      spot: null,
      title: '港中大（深圳）校园掠影',
      subtitle: '香港中文大学（深圳）自由摄影'
    })
  }

  function isPhotoModeActive() {
    return mode === 'viewfinder' || mode === 'preview'
  }

  function isGalleryOpen() {
    return galleryOpen
  }

  function isPlayerHidden() {
    return isPhotoModeActive() && playerHidden
  }

  function getCount() {
    return checked.size
  }

  function getPhotos() {
    return entries.map((spot) => {
      const rec = landmarkPhotos.get(spot.index)
      return {
        id: spot.id,
        title: rec?.title || spot.title,
        subtitle: rec?.subtitle || spot.subtitle,
        dataUrl: rec?.imageDataUrl || '',
        dateText: rec?.dateText || ''
      }
    })
  }

  function getProgress() {
    return {
      done: checked.size,
      total,
      complete: total > 0 && checked.size === total
    }
  }

  function reset() {
    if (disposed) return
    if (mode !== 'idle') exitPhotoMode()
    if (galleryOpen) closeGallery()
    checked.clear()
    landmarkPhotos.clear()
    landmarkOrder.clear()
    celebrationLeft = 0
    pendingCelebration = false
    celebrationEl.classList.remove('is-visible')
    hidePrompt()
    renderBadge()
  }

  function dispose() {
    if (disposed) return
    if (mode !== 'idle') exitPhotoMode()
    if (galleryOpen) closeGallery()
    disposed = true

    if (toastTimer) {
      clearTimeout(toastTimer)
      toastTimer = null
    }
    if (flashTimer) {
      clearTimeout(flashTimer)
      flashTimer = null
    }

    while (cleanups.length) {
      const fn = cleanups.pop()
      try {
        fn()
      } catch {
        // 忽略单个监听器清理错误
      }
    }

    checked.clear()
    landmarkPhotos.clear()
    landmarkOrder.clear()
    hudRoot.remove()
    overlayRoot.remove()
    style.remove()

    if (ownedAudioContext) {
      try {
        const closed = ownedAudioContext.close()
        closed?.catch?.(() => {})
      } catch {
        // 已关闭的音频上下文无需重复处理
      }
      ownedAudioContext = null
    }
  }

  renderBadge()

  return {
    update,
    tryTrigger,
    openFreePhoto,
    toggleGallery,
    isPhotoModeActive,
    isGalleryOpen,
    isPlayerHidden,
    updatePhotoCamera,
    reset,
    getCount,
    getProgress,
    getPhotos,
    dispose
  }
}
