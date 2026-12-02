# CHANGELOG

> 规则：只追加，不改别人的行；改 schema 必须先在这里写一条，等两人确认后再动代码。

## Geometry · 2026-12-02（内容侧）

- 入口翼从“离 B 栋 18m 的独立盒子 + 玻璃连廊”改为**贴住 B 栋南立面**：`siteZ = bSouth + 5.2 + 0.2`，实测 gap 0.18m；`linkLen ≈ 0` 时连廊整体跳过，避免负长度几何。
- 出生点仍在 `zFront + 6.5`，坐标变为 `(-141.7, 0, -131.3)`。
- 门口加 14×7m 铺装前场 + 2 个花箱绿植（`pavingTexture`）。
- 7 间教室标志物 3D 化：`data/landmarks.json` + `src/world/landmarks.js`；03/05/06/07 的遮挡/朝向按 partner 复核值修正（`97340e9`）。
- `?classsite=0,20` 可回到旧位置做对比。

## Render · 2026-12-01（内容侧）

按“真实感”方案做的第一轮参数收口，只动光照/阴影/相机，不改几何：

- ACES 保留，`toneMappingExposure` 1.04 → **0.98**
- `scene.environmentIntensity` 0.65 → **0.42**
- HemisphereLight 0.55 → **0.32**；AmbientLight 0.22 → **0.04**；DirectionalLight 2.7 → **2.35**
- 方向光阴影正交范围 ±200m → **±75m**，texel 密度约 0.2m → 0.07m；`near=1`
- 阴影 `far` 定 **600**（不是方案里的 250）：太阳在 260m 外，250 会把整个场景挡在阴影视锥外，阴影直接消失
- 相机 `near` 0.1 → **0.25**，`far` 保持 4200，避免裁掉远处 OSM 建筑
- DEV 构建暴露 `window.__TA_RENDERER__`，方便控制台测 draw calls / p95
- 新增 `?demoSafe=1` 低负载模式：像素比压到 1、关抗锯齿、阴影降到 1024，`far` 仍保持 600

## UI · 2026-11-26（内容侧）

像素风手机（GTA 风格，右下常驻，Tab 开关）：

- 264×520，等宽字、扫描线、深绿底 + 荧光绿/琥珀/红三色，直角无圆角
- 五个应用：`MESSAGES`（3 条未读：食堂、图书馆、社团）、`MAP`（区域/星/锚点）、`CAMERA`（取景框 + REC）、`MUSIC`（三首曲目播放态）、`SYSTEM`（build/署名）
- 手机开着走路仍会触发校长追逐；死亡时自动收起；ESC 关闭
- 新增 `src/ui/phone.js`，`main.js` 接入 Tab 与死亡流程
- 像素字体 `Press Start 2P`（本地 woff2，OFL）只用于英文标签；图标改成 16×16 内联 SVG
- 应用名收成短标签：`MSG / MAP / CAM / MUS / SYS`

## UI · 2026-11-24（内容侧）

死亡地图（`src/ui/minimap.js`，SVG 版）的可读性打磨：

- 顶部加 `CHOOSE RESPAWN` 标题，底部操作提示改成英文 `↑↓ / 1-4 · ENTER / CLICK AGAIN`
- 锚点名字从“选中才显示”改成**常显**，按奇偶上下错开，避免三个门名字叠在一起
- 选中项放大 1.12x、外圈加粗，未选中保持 0.9 透明度

## Perf / Cleanup · 2026-11-24（内容侧）

针对合并版“冷启动重、端口漂移、文档漂移”做的一轮整理：

- **固定端口 5181**：`vite.config.js` 和 `package.json` 的 dev/preview 全部写死，5173 被别的项目占用也不会漂。
- **VRM 懒加载**：`src/npc/classmates.js` 改成动态 `import('@pixiv/three-vrm')`，进教室或启动 5 秒后才拉 12MB 的 `deepseek-reset.vrm`；构建里 three-vrm 单独成 148KB chunk。
- **标题卡可跳过**：`main.js` 里任意按键/点击立刻收掉 3.6 秒的 `CAMPUS` 标题。
- **数据体检**：新增 `scripts/validate-world.mjs` + `npm run validate`，检查锚点/门/building/bit/台词引用。
- **删死代码**：移除未使用的旧切片 `src/player/`。
- **文档对齐**：README 的端口改 5181、死亡地图 320 → 520。

验证：`npm run validate` 通过（7 锚点 / 3 门 / 2 bit / 23 台词）；`node scripts/test-bits.mjs` 9 组全过；`npm run build` 通过。

## Hotfix · 2026-11-20 晚（内容侧，已推）

为了让项目能直接试玩，动了三个 Partner 文件，**review 时请确认**：

- `index.html`：`#classq` 换成 Principal Xu 三选一，选项加 `data-opt`
- `src/bits/bits.js`：`correct = 3`；`readAnswer` 支持小键盘 `Numpad1/2/3`
- `src/main.js`：`death` 带 `reason`，按原因传 `WRONG` / `CAUGHT` 标题
- `src/core/director.js`：`caught` 时间轴读 `opts.title`
- `vite.config.js`：加 `server.watch.ignored`，修掉编辑数据文件时的 EBUSY
- `scripts/test-bits.mjs`：断言改成「答错一次直接死」「答对按 3」

**新增**
- `src/ui/minimap.js`：常驻左上小地图，按 `world.json` 的 bounds / buildings / props / 门 / 锚点实时绘制；死亡时放大到 520 进入点选模式（点一下选中，再点一下确认）。
- `main.js`：创建 minimap，每帧 `update(player)`；死亡 `setSelectMode(anchors, cb)`，醒来 `setMode('normal')`。
- `src/ui/blackout.js`：`showPicker(..., { showList: false })`，选点列表让位给地图。
- `data/world.json`：补一扇连廊门（`-0.5, -6.2 → a_corridor`），连廊现在能从广场走进去。

**验证**：9 组测试全过；`npm run build` 通过；dev server 200。

**新增**：`docs/minimap-draft.png` / `.svg`（小地图草图，待 Partner 接）

## Unreleased · 内容侧 — 2026-11-20

**改了**
- `data/lines.json`：8 → 19 条，新增 `PHONE_ESCAPED`、`STAR_LIMIT`、`CAUGHT_SUB`、`CLASS_Q`、`CLASS_OPT_1/2/3`、`ANCHOR_CLASSROOM/CORRIDOR/LIBRARY/PLAZA`。
- `data/bits.json`：两条 bit 的 `cooldown` 由 `"TBD"` 改为 `0`，与代码"无冷却、死亡后复位"一致。

**新增（文档）**
- `docs/test-log.md`、`docs/SHOT-LIST.md`、`docs/REPLY-v0.3.md`、`docs/PATCH-v2.1.md`（提案，未确认）、`docs/WORK-LOG-2026-11-20.md`。

**没有改**
- `src/`、`data/world.json`、`index.html`、`package.json`。

**待确认（见 PATCH-v2.1）**
- `CHASER_SPEED` 3.6 → 4.6；刷点改前方 10m；追逐上限 8 秒。
- `rooms[].exit` + `a_out_*` 三个出口锚点（schema v2.1）。
- 连廊补一扇门（现在只能调试传送进去）。

## v0.2.0 — 2026-11-20 · schema v2 + 四条拍板落地（Partner 侧）

**schema v2（已确认，`meta.version: 2`）**
- `rooms[].kind: "room" | "corridor"`，缺省 `room`；房间形态由数据显式声明，不再按长宽比推断。
- 门统一 `type: "door"` + `"to": "a_classroom"`；删掉 `door_classroom` / `door_library` 两个 type。
- `a_corridor` 归到连廊这条 `rooms` 记录自己的 `anchors`（`outdoor.anchors` 只剩 `a_plaza`）。
- `rooms[].camera.pos / lookAt` 定为**相对 origin 的局部坐标**，且必须落在房间包围盒内；教室示例机位由 `[6,5,8]`（错，在房间外）改为 `[4.2, 3.2, 3.6]`。
- 地面 `26×26` 包 `bounds 20×20`（相机偏移 `[0,6,9]` 会出界）。
- 规格侧改动整理成可照抄的补丁：`docs/SPEC-PATCH.md`（§3 / §5 / §6 / §8 / §9 / §12）。

**依赖**
- 删除 `three-player-controller@0.6.3` 与 `three-mesh-bvh@0.7.8`（装上但没有使用，也不打算用）；`package.json` 运行时依赖只剩 `three@0.169.0`，dev 只剩 `vite@5.4.11`。
- 连带好处：不需要再为 MIT 模板署名；`npm install` 从 14 个包降到 3 个。

**规则（按拍板）**
- 校长速度固定 `CHASER_SPEED = 3.6`（玩家走 3.2、跑 6.0）；删除"1.05×走路 / 0.6×跑步"的双值写法。
- 逃跑只有一条路：进任意房间（`player.zone !== 'outdoor'`）→ 2 秒后校长放弃，星保留、bit 复位。移动端没有"丢失视线"分支，也不做体力。
- 星跨 bit 保留，死亡才清零；**满 3 星时任何一次违规直接带走**（`phone_walk` 第三次触发不再进入追逐，直接 `death`）。
- `bits.reset()` 默认保星；只有死亡流程和手动 `R`（`reset({ keepStars: false })`）才清零。
- 玩家不在同一 zone 时校长原地不动（不穿墙追到 x=100 的房间）。

**校验（builder 新增，数据写错会当场说出来）**
- `kind` 非法值告警并回落 `room`。
- `door.to` 指向不存在的锚点告警。
- 四个锚点（教室/连廊/图书馆/广场）缺任何一个告警（选点界面会少一项）。
- 机位越界告警保留。

**验证**
- `node scripts/test-bits.mjs` → 9 组通过（新增：进门逃跑 / 3 星直接带走 / reset 保星）。
- `npm run build` → 通过。
- 截图点验：v2 数据下两扇门正常渲染、教室新机位取景正常（`?anchor=a_classroom`）。

**留给内容侧的三处**
1. 逃跑成功没有台词（缺一条 `PHONE_ESCAPED`），`bits` 里只做了行为，没加文案。
2. `bits.json` 的 `cooldown` 仍写 `"TBD"`：代码行为是"无冷却、死亡后复位"，数据里要不要改成 `0` 由内容侧定。
3. `world.json` 的摆位/贴图名仍是占位值，等实拍后由内容侧替换。

## v0.1.0 — 2026-11-19 · W0 垂直切片（B 侧骨架 + A 侧占位数据）

**新增（B 的文件）**
- `package.json` / `vite.config.js` / `index.html`：Vite + three 0.169.0（写死）+ 原生 ESM，UI 用 HTML 覆盖层。
- `src/core/`：`loop`（固定 60Hz + 插值）、`state`（五态 + 非法跳转拦截）、`director`（caught / wake_up_full / wake_up_light / respawn）、`eventbus`。
- `src/world/`：`builder`（world.json → 几何/碰撞/锚点/机位）、`props`（道具注册表）。
- `src/player/`：`input`、`player`（胶囊移动 + 锚点传送 + 手机状态）、`camera`（室外跟随 / 室内固定机位 / 震屏）。
- `src/npc/chaser.js`：校长与保安共用，直线追 + 距离判定。
- `src/bits/bits.js`：phone_walk、class_sleep 全链路（计时 → 加星 → 追逐 / 点名答题 → 死亡）。
- `src/ui/`：`hud`（星/区域/双语字幕/手机/答题卡）、`blackout`（黑屏/选点/醒来遮罩）。
- `src/audio/audio.js`：WebAudio 合成音（无素材）。
- `src/main.js`：装配 + 按键分派 + 死亡→选点→醒来流程。
- `scripts/test-bits.mjs`：无头自测，6 组断言。
- `README.md`、`docs/REVIEW.md`（规格缺口清单）、`docs/DEV-NOTES.md`（每文件 5 行说明）、`.gitignore`。

**新增（A 的文件的占位版本，等 A 覆盖）**
- `data/world.json`：广场 26×26 地面（bounds 20×20）、一面立面、教室/图书馆/连廊三条 rooms、4 个锚点、3 个机位。

**没有做的事（刻意的）**
- 没有改 schema：`world.json` 字段名与 §6 完全一致；`camera.pos/lookAt` 按"相对 origin 的局部坐标"解释（**新增约定，需确认**）。
- 没有加 `door` 字段：门 → 房间用 prop 的 `type` 约定（`door_classroom` / `door_library`，在 `world/props.js` 注册）。**如需改成字段，属改 schema，等确认。**
- 没有接 `three-player-controller`：其 `PlayerControllerOptions` 强制要求带 `idle/walk/run/jump` 命名片段的 GLB，当前无角色模型，按 §15 备案走自写控制器。**接口已按 §7 对齐（`teleport / setPhone / update / onCapture`），后续替换只动 `src/player/player.js`。**
- 没有编 `cooldown: "TBD"` 的数值：运行时兜底为"死亡后复位、无冷却"。
- 没有做图书馆与食堂的 bit。

**需要两人确认的 4 件事**
1. `camera.pos/lookAt` 是相对 `origin` 的局部坐标 —— 确认后写进规格 §6 规则。
2. 连廊用 `rooms` 里一条 `shell: "room_3x8x3.8"` 表达（最短边 < 4m 视为走廊，两端敞开、两侧开窗）。
3. 门 → 房间用 prop type 约定，还是给 prop 加 `to` 字段（后者是改 schema）。
4. 校长速度取 3.36（1.05×走路）还是 3.6（0.6×跑步），以及"玩家跑起来就追不上"要不要加丢失分支。

**验证记录**
- `node scripts/test-bits.mjs` → 6 组通过（计时 / 中断清零 / 加星 / 逐出 / 答对 / 状态机）。
- `npm run build` → 通过，产物 517KB（gzip 134KB）。
- 截图点验：教室内部机位、广场、选点界面、追逐者比例（`?screen=anchors`、`?spawn=1`）。
