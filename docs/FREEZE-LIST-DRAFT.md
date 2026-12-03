# 12/5 冻结清单（初稿，2026-12-02）

> 状态：draft。12/3 20:00 前定稿；12/5 白天最后复测后冻结。冻结后只修 P0 bug，不改下列几何/锚点/门位/教室壳。

## 冻结范围

| 区域 | 文件 / 数据 | 冻结内容 |
|---|---|---|
| 翼楼 / 主入口 | `src/main.js` 的 `BLD_*`、`zFront/zBack/CORR_*`、入口雨棚/台阶/玻璃门 | 尺寸、坐标、朝向、台阶高度 |
| B 连廊 | `src/main.js` 的 `linkW/linkStart/linkEnd/linkFloorY/linkRoofY`、玻璃墙/顶/门洞/碰撞体 | 连廊长度、地面高度、与 B 的接缝 |
| 走廊 | `src/main.js` 走廊地板/天花/灯/侧墙、`CORR_W/CORR_D/CORR_H` | 走廊宽度、墙线、灯位 |
| 8 个门位 | `src/main.js` 的 `CLASS_DOOR_X(i)`、门框/门扇/门牌循环 | 门中心 x、z、门牌 y、门洞尺寸 |
| 教室壳 | `src/world/builder.js` 的 `room_10x8x4`、`src/main.js` 的 `roomThemes`、`data/world.json` 的 room shell | 教室 10×8×4、前后墙、门洞 |
| 课桌 / 讲台 | `src/world/builder.js`、`data/world.json` props | 6 张课桌、讲台、黑板位置和碰撞 |
| 传送锚点 | `src/main.js` roomDefs anchors、`data/world.json` anchors、`src/campus/player/player.js` 的 `a_*` 使用 | 出生点、门内/门外落点、目标朝向 |
| 7 个教室标志物 | `data/landmarks.json`、`src/world/landmarks.js` | 7 个 prop 的 room/pos/size/rotY |
| 室外 OSM 场景 | `data/campus-osm.json`、`src/campus/world/campus-osm.js`、`src/campus/world/facade.js` | 建筑轮廓/高度、道路、树/棕榈实例数量与位置 |
| 碰撞与地面 | `src/campus/player/player.js` 的 zone 碰撞、道路/台阶采样、室内 floorY | 碰撞盒、接地高度、门/走廊可通行性 |
| 相机分区 | `src/campus/player/camera.js`、`src/main.js` 的 `indoorFollow` zones/anchors | 室内第三人称距离/俯仰、室外避墙、切换点 |

## 不冻结（可继续改）

- `docs/` 文案、`docs/DEMO-SCRIPT.md`、`docs/QA-2MIN.md`、`docs/test-log.md`
- `src/ui/phone.js`、`index.html` 手机 UI 样式（组员负责，未经同意不改）
- 台词/字幕内容：`data/lines.json`、`data/bits.json`（只改文案，不改 bit 时序）
- 音频、贴图、角色立绘/模型资源
- 非几何 bug 修复、性能开关（`?demoSafe=1`、stats）

## 冻结后变更规则

1. 先 `git pull --rebase origin main`，再推；每天至少推一次。
2. `src/main.js` 的几何块、`CLASS_DOOR_X`、房间 origin、`data/world.json` 壳、`data/campus-osm.json`、锚点坐标一律不改。
3. 需要改的只允许：P0 崩溃/卡死/门走不进去/点名流程错误；改完在 `docs/test-log.md` 记录复现与验证。
4. 不改阴影 ±75m / 相机 far=600；不加 Bloom/SSAO；不换相机系统；不加新系统。
5. 任何几何例外必须同时更新本清单并在群里说明，默认拒绝。

## 2026-12-02 复核后的定稿数值

> 入口翼已贴到 B 栋南立面（`7f69510` + `a5119ea`），走廊和 8 门整体南移；下列数值以当前 `main` 源码为准。

### 翼楼 / 走廊 / 门位

- `siteX = -141.70186`
- `siteZ ≈ -142.98`（`zFront = -137.78`，`zBack = -148.18`，翼楼后墙距 B 栋面约 0.2m）
- `CORR_Z = -140.18`，`CORR_N = -142.28`，`CORR_S = -138.08`
- 新出生点：`(-141.70186, 7.91650, -131.28)`；走廊地面 `siteY = 8.20623`
- 主入口室外交互点：`z = -136.68`，半径 3.2；进走廊落点 `a_corridor = (-154.70186, 8.20623, -140.18)`（走廊西端）
- 走廊出口交互点：`z = -139.08`
- 8 个教室门交互点：`z = -141.23`，半径 2.4；x（01→08）：
  `-156.50186, -152.27329, -148.04472, -143.81615, -139.58757, -135.35900, -131.13043, -126.90186`
- 门牌：`z = -142.15`，`y = 11.15623`
- 连廊：`linkStart ≈ -149.43`，`linkEnd = -148.85`，`linkLen ≈ -0.58`，`if (linkLen > 1.0)` 为 false，**不再生成连廊几何**；翼楼后墙玻璃门正对 B 栋墙面，复核无可见漏光缝隙或悬空。
- 连廊跳过后的接缝仍按“翼楼后墙 + 玻璃门”冻结；若后续改连廊长度/门洞，必须重新复核。

### 7 个教室标志物（唯一事实源：`data/landmarks.json`）

`docs/P1-LANDMARKS.json` 已过时，不作为事实源。

| 房间 | prop | pos (x,y,z) | size (x,y,z) | rotY |
|---|---|---|---|---:|
| classroom_2 | exam_clock | 5018.0, 2.8, 4996.05 | 0.7, 0.7, 0.12 | 0 |
| classroom_3 | sofa | 5033.3, 0.425, 5003.4 | 2.0, 0.85, 0.9 | 3.1416 |
| classroom_4 | lab_bench | 5050.2, 0.475, 4997.0 | 1.4, 0.95, 0.7 | 1.5708 |
| classroom_5 | bookshelf | 5067.5, 1.1, 5000.4 | 2.4, 2.2, 0.5 | 1.5708 |
| classroom_6 | piano | 5093.9, 0.55, 4997.2 | 1.6, 1.1, 0.8 | 0 |
| classroom_7 | easel | 5112.0, 0.85, 5002.8 | 0.9, 1.7, 0.7 | -2.18 |
| classroom_8 | projector_screen | 5126.0, 2.2, 4996.1 | 2.4, 1.4, 0.08 | 0 |

### 出生点步道 / 路灯 / 长椅 / 入口立面（12/2 最终值）

- 出生点：`(-141.70186, 7.92850, -131.28)`，脚下为步道顶面，不再站草地
- 步道：`4.2 × 6.4`，中心 `(siteX, walkY, zFront + 4.0)`，`walkY = pathY + 0.012`；`stepPad` 半尺寸 `2.1 × 3.2`
- 两侧路缘：`x = siteX ± 2.17`，`y = walkY + 0.04`，长 `6.4`
- 路灯：2 盏，灯杆 `x = siteX - 2.65, z = zFront + 4.8` 与 `x = siteX + 2.65, z = zFront + 2.8`；杆高 `2.55`；AABB 半宽 `0.16`，高 `2.7`
- 长椅：`x = siteX + 3.35, z = zFront + 3.4`；AABB `x ± 0.38`，`y 0..0.95`，`z ± 1.0`
- 雨棚：黑色顶板保留；新增石色檐口 `8.35 × 0.28 × 0.14`，中心 `(siteX, siteY + 3.35, zFront + 1.9)`；两根斜撑和两盏暖色下照灯
- 窗框：侧墙/前墙窗均加五条 trim 窗框；楼层线 `y = siteY + 1.18` 与 `siteY + 4.18`
- 碰撞：路灯和长椅已加入 `world.zones.outdoor.extraColliders`；chaser 的翼楼碰撞也保留
- 教室座位：熊大移至 classroom_6 后排 `(-3.2, 2.66)`；01 班三人固定为鲸鱼娘 VRM + 奶龙/奶蛙 3D 坐姿低模（相对座位：鲸鱼娘 `(-3.25,-0.35)`、奶龙 `(3.25,-0.35)`、奶蛙 `(1.65,-1.25)`，座面高 `0.46`），不再是纸片立牌

### 街面角色（12/3 定稿）
- **默认关闭**：正常进入游戏不生成街面角色；仅调试时 `?streetChars=1` 启用。
- 代码保留 `src/npc/campus-characters.js` 和开关，**冻结前不删除**；12/4 不再改街面角色。
- 猪猪侠、熊大、熊二、迪迦等第三方 IP 默认不进入演示画面，避免公开演示风险；演示后按方案 D 重做。

### 室外核心区 v2（outdoor-core，12/3 总装定稿）
> 默认启用 `src/campus/world/outdoor-core/`（42.25° 真实 OSM 斜向轴网），旧版模块保留并可通过 `?legacyOutdoor=1` 一键回滚。

- **单一事实源**：`src/campus/world/outdoor-core/layout.js`（轴网 `U_NE=(+0.6724,-0.7402)`、`N_NW=(-0.7402,-0.6724)`）
- **教学楼 B 西北主入口（90° 正对百万大道）**：`src/campus/world/outdoor-core/teaching-b-portal.js`
  - 门头原点：`(-220.0, -183.0)`；交互点 `(-222.2, -185.0)`（半径 `3.6`）；出生点 / 出楼落点 `(-226.0, -188.5)`
  - 门旁行草木牌：`src/campus/world/plaque.js` + `public/textures/plaque-walk-phone.jpg`（TB 左侧红褐竖格栅 + TC/TD 临街三处）
- **室内走廊与 01–08 门（彻底解耦）**：`src/main.js` 独立原点 `(4900, 0, 5000)`，南侧玻璃 `EXIT` 门返回 `a_out_corridor`，与室外地形/OSM 墙体零穿模
- **百万大道与 `2026 I♥CUHKSZ`**：`src/campus/world/outdoor-core/million-avenue.js`
  - 中央草坪中心 `(-270.2, -152.4)`，14 棵合批行道树 + 树池框，8 根紫红双面竖旗灯杆（`学术界对话` / `工业界对话`）
  - `2026 I♥CUHKSZ` 坐标 `(-238.5, -187.4)`，沿大道中轴朝西南正对图书馆与 TD 之间
- **大学图书馆 45° 斜向入口**：`src/campus/world/outdoor-core/library-entrance.js`
  - 东北凹口 `(-312.5, -211.0)`，18 级严格单调台阶（总高 `2.85m`）+ 8 折弧形铝板橙窗悬挑 + 红色竖联 + 双迎客松
  - 锚点 `a_library` 自动落至台阶前广场，直面入口
- **L 形双段国旗走廊与镜面水池**：`src/campus/world/outdoor-core/flag-corridor-v2.js` + `src/campus/world/campus-osm.js`
  - `seg1 (-342,-145) -> (-296,-98.5)` + `seg2 (-296,-98.5) -> (-286.5,-109.0)`，北檐 `Welcome` 紫幅 + 双排 10 国旗 + 校训柱旗
  - OSM 水池 `w732726579` 升级为深色镜面水池，压平缓冲收至 `r + 6m`；关闭 OSM 越界室内梁与自动连桥
- **自动验收命令**：`npm.cmd run validate`、`node scripts/test-bits.mjs`（11/11）、`node scripts/check-outdoor-core.mjs`（55 地标 + 864 采样点）、`npm.cmd run build`
