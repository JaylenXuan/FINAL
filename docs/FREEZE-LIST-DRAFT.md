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
