import { layout } from './layout.js'
import { buildTeachingBPortal } from './teaching-b-portal.js'
import { buildMillionAvenue } from './million-avenue.js'
import { buildLibraryEntrance } from './library-entrance.js'
import { buildFlagCorridorV2 } from './flag-corridor-v2.js'
import { buildMirrorPool } from './mirror-pool.js'
import { buildHorizonBackdrop } from './horizon-backdrop.js'
import { buildStudentCentre } from './student-centre.js'

/**
 * 室外核心区 v2 总装入口（统一接收 layout + heightAt，汇总 stepPads / colliders / interactables / anchors / update）。
 *
 * 完整核心模块：
 *   - teaching-b-portal.js（教学楼 B 90° 西门头 + 前坪 + 3 块实拍行草木牌）
 *   - million-avenue.js（百万大道贴坡铺装 / 中央草坪 / 2026 标志 / 行道树 / 紫红旗灯杆）
 *   - library-entrance.js（大学图书馆 45° 斜向弧形悬挑入口 + 18 级严格单调台阶）
 *   - flag-corridor-v2.js（L 形双段国旗走廊 + Welcome 紫幅 + 双排 10 国旗）
 *   - mirror-pool.js（95m 实时镜面反射水池 + 鹅卵石暗槽石沿 + 图书馆前花岗岩硬质广场）
 *   - horizon-backdrop.js（东北尽头近中远三层补景 + 岭南树冠墙 + 神仙岭青山天际线）
 *   - student-centre.js（学生中心正门铭牌 + 露天咖啡遮阳伞区 + 百团招新公告栏与帐篷）
 */
export function buildOutdoorCore(scene, world, { heightAt, demoSafe = false, optionalBuilders = [] } = {}) {
  const builders = [
    buildTeachingBPortal,
    buildMillionAvenue,
    buildLibraryEntrance,
    buildFlagCorridorV2,
    buildMirrorPool,
    buildHorizonBackdrop,
    buildStudentCentre,
    ...optionalBuilders
  ]
  const groups = []
  const updaters = []
  let entranceAnchor = null

  world.stepPads = world.stepPads || []
  world.interactables = world.interactables || []
  world.zones.outdoor.extraColliders = world.zones.outdoor.extraColliders || []
  world.zones.outdoor.polyColliders = world.zones.outdoor.polyColliders || []

  const waterPoly = world.mirrorPoolMeta?.poly || null
  const waterSurface = world.mirrorPoolMeta?.surface ?? null

  for (const fn of builders) {
    if (typeof fn !== 'function') continue
    const res = fn(scene, { layout, heightAt, waterPoly, waterSurface, demoSafe })
    if (!res) continue
    if (res.group) groups.push(res.group)
    if (typeof res.update === 'function') updaters.push(res.update)
    for (const pad of res.stepPads || []) world.stepPads.push(pad)
    for (const col of res.colliders || []) world.zones.outdoor.extraColliders.push(col)
    for (const pcol of res.polyColliders || []) world.zones.outdoor.polyColliders.push(pcol)
    for (const it of res.interactables || []) world.interactables.push(it)
    for (const a of res.anchors || []) {
      world.anchors.set(a.id, a)
      if (a.id === 'a_teach_entrance') entranceAnchor = a
    }
  }

  const update = (dt) => {
    for (let i = 0; i < updaters.length; i++) updaters[i](dt)
  }

  return { layout, groups, entranceAnchor, update }
}

export { layout }
