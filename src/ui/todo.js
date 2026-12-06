/**
 * 轻量级「今日港中深存活清单（0/4）」微主线 HUD
 * 把现有 4 大核心玩法（买饮料/骑单车、01 班点名、学生中心/03 社团室抽签、保卫处追逐）
 * 串成一条有目标感、有通关反馈的校园生存闭环；受 H 键纯净模式与拍照模式自动隐藏。
 */

const TODO_STYLES = `
.aie-todo {
  position: fixed;
  top: 114px;
  right: 24px;
  z-index: 16;
  width: 236px;
  padding: 11px 13px 10px;
  border: 1px solid rgba(196, 174, 255, .28);
  border-radius: 13px;
  background: rgba(11, 14, 22, .68);
  box-shadow: 0 14px 36px rgba(0, 0, 0, .32);
  backdrop-filter: blur(12px) saturate(1.15);
  -webkit-backdrop-filter: blur(12px) saturate(1.15);
  color: #f4f1ea;
  font: 500 11.5px/1.35 "Inter", "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  pointer-events: none;
  transition: opacity .22s ease, border-color .25s ease;
}
.aie-todo.is-complete {
  border-color: rgba(244, 196, 84, .62);
  box-shadow: 0 0 24px rgba(173, 114, 255, .28), 0 14px 36px rgba(0, 0, 0, .34);
}
.aie-todo__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255, 255, 255, .1);
}
.aie-todo__title {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: .04em;
  color: #f8e4ad;
}
.aie-todo__count {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(155, 118, 255, .24);
  border: 1px solid rgba(196, 174, 255, .36);
  color: #f6f1ff;
  font: 700 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
}
.aie-todo.is-complete .aie-todo__count {
  background: rgba(244, 196, 84, .24);
  border-color: rgba(244, 196, 84, .65);
  color: #ffe39b;
}
.aie-todo__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.aie-todo__item {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  color: rgba(244, 241, 234, .88);
  transition: color .2s ease, opacity .2s ease;
}
.aie-todo__box {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  margin-top: 1px;
  border-radius: 4px;
  border: 1.5px solid rgba(215, 206, 236, .45);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 800;
  color: transparent;
  transition: all .2s ease;
}
.aie-todo__item.is-done {
  color: rgba(196, 238, 192, .72);
  text-decoration: line-through;
}
.aie-todo__item.is-done .aie-todo__box {
  background: #48b878;
  border-color: #6ee09c;
  color: #0b1410;
}
@media (max-width: 720px) {
  .aie-todo { display: none; }
}
`

const ITEMS = [
  { id: 'morning', label: '早八续命：买饮料或骑紫金单车' },
  { id: 'classroom', label: '课堂渡劫：01 班答对点名下课' },
  { id: 'club', label: '社团巡礼：学生中心或 03 室抽签' },
  { id: 'chase', label: '校园逃生：触发一次保卫处追捕' }
]

export function createCampusTodo({ ui, audio } = {}) {
  const doneSet = new Set()
  let celebrated = false

  const style = document.createElement('style')
  style.dataset.aieTodo = ''
  style.textContent = TODO_STYLES
  document.head.appendChild(style)

  const host = document.getElementById('hud') || document.body
  const root = document.createElement('div')
  root.className = 'aie-todo'
  root.innerHTML = `
    <div class="aie-todo__head">
      <span class="aie-todo__title">今日港中深存活清单</span>
      <span class="aie-todo__count" data-todo-count>0/${ITEMS.length}</span>
    </div>
    <div class="aie-todo__list">
      ${ITEMS.map(
        (it) =>
          `<div class="aie-todo__item" data-todo-id="${it.id}"><span class="aie-todo__box">✓</span><span>${it.label}</span></div>`
      ).join('')}
    </div>
  `
  host.appendChild(root)

  const countEl = root.querySelector('[data-todo-count]')
  const itemEls = new Map(ITEMS.map((it) => [it.id, root.querySelector(`[data-todo-id="${it.id}"]`)]))

  function render() {
    const n = doneSet.size
    countEl.textContent = `${n}/${ITEMS.length}`
    root.classList.toggle('is-complete', n >= ITEMS.length)
    for (const [id, el] of itemEls) {
      el?.classList.toggle('is-done', doneSet.has(id))
    }
  }

  function complete(id) {
    if (!itemEls.has(id) || doneSet.has(id)) return false
    doneSet.add(id)
    render()
    if (doneSet.size >= ITEMS.length && !celebrated) {
      celebrated = true
      try { audio?.confirm?.() } catch { /* ignore */ }
      ui?.subtitle?.(
        {
          en: 'CUHKSZ Day Complete! AIE1101 GPA 4.0',
          zh: '今日港中深存活清单 4/4 全达成！AIE1101 期末满绩通关！',
          zhOnly: true
        },
        3.8
      )
    }
    return true
  }

  function reset() {
    doneSet.clear()
    celebrated = false
    render()
  }

  render()
  return { complete, reset, getCount: () => doneSet.size }
}
