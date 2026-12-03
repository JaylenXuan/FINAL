# QA 2 分钟提纲

> 7 个基础问题按评委提问选答，每个 20 秒左右；另备 2 个加分技术亮点，在追问或自由提问时使用。用英文答，回答里只放能验证的事实；不会的就承认，别编。
> 演示脚本见 `DEMO-SCRIPT.md`。

## 1. 这是什么？

> It's a browser-based 3D campus sandbox. You play as a dragon, walk into Teaching B, attend a class, get caught by the principal if you walk with your phone, and respawn from a GTA-style map.
>
> 中文要点：浏览器 3D 校园沙盒；龙主角；上课/手机/追逐/死亡选点四个循环。

## 2. 校园是怎么做的？

> The campus uses real OpenStreetMap footprints — 350 buildings, 43 of them named, including Teaching B and the library. Facades, windows and asphalt are generated procedurally with CanvasTexture, plus one local campus photo for the wooden sign, so it runs 100% offline with zero network dependencies.
>
> 中文要点：OSM 真实轮廓；立面/路面程序化生成 + 1 张本地实拍木牌贴图；纯离线可跑。

## 3. 为什么是游戏，不是工具？

> The goal is to make campus rules playable. Walking with your phone, roll call, being caught — these are the rules students already know. A game lets people feel them instead of reading them.
>
> 中文要点：把校园规则变成可玩的循环；不读说明，直接体验。

## 4. AI 用了多少？

> AI wrote most of the code and the procedural texture generators. We decided the scope, cut features, tuned values and tested everything. The AI usage log in `docs/AI-LOG.md` records what was accepted and what was rejected.
>
> 中文要点：AI 写代码和程序化贴图；人做取舍、调参、验收；日志可查。
> 不要说“全是 AI 做的”，也不要說“没用 AI”。

## 5. 最难的技术部分？

> Keeping a real-world campus at 60fps in a browser. We cap the pixel ratio, shrink the shadow camera to 75 meters around the player, and update shadows only every 3 meters. The stats overlay showed 56fps at 193 draw calls on an RTX 5070 laptop.
>
> 中文要点：真实尺度 + 浏览器性能；像素比、阴影范围、更新频率；有实测数字。

## 6. 怎么测试的？

> Three layers: a data validator for anchors, doors and lines; 11 automated bit tests for the state machine and death rules plus an outdoor-core spatial clearance check; and manual playtests on the demo route. The test log is in `docs/test-log.md`.
>
> 中文要点：数据体检 + 11 组自动状态机测试与室外空间净距校验 + 人工试玩；记录在 test-log。

## 7. 如果还有时间？

> A fuller street-level pass on the entrance forecourt, unique props for the other seven classrooms, and more playtest evidence. We deliberately stopped at the demo loop instead of building eight full classrooms.
>
> 中文要点：入口前场的街道细节、其余 7 间教室各自的道具、更多试玩记录；先保演示闭环，不铺八间完整课程。

## 8. 加分亮点①：42.25° 真实校园 OSM 斜向轴网怎么统一？

> The core campus follows a 42.25-degree axis derived from real OSM geometry. A shared coordinate contract in `layout.js` defines the basis vectors, local-to-world conversion, mesh rotation and player yaw. Every outdoor module uses it, so the 90-degree Teaching B gate, 45-degree library entrance, walkable surfaces, colliders and anchors stay aligned.
>
> 中文要点：不是把单个模型旋转 42.25° 就结束，而是让建筑、道路、地形、碰撞和角色共用一套**统一坐标合同**。`src/campus/world/outdoor-core/layout.js` 统一导出 `U_NE/U_SE/N_NW`、`localToWorld`、`meshRotYForDir` 和 `playerYawDegForDir`；其中 Mesh 的局部前方是 `+Z`，玩家局部前方是 `-Z`，两者不能手写同一套正负号。各模块只调用合同，不各自猜角度，因此 90° 西门、45° 图书馆入口、可站立面和复活锚点不会各算各的。

## 9. 加分亮点②：室外 Draw Calls 怎么从 800+ 压到 200 以内？

> We batch static geometry by material, bake the terrain into a single height source, and split long roads into segments no longer than six meters. Together, these changes reduced outdoor draw calls from over 800 to under 200, keeping the scene smooth at 2K resolution while preventing long roads from floating above or sinking into the terrain.
>
> 中文要点：**几何合批**把同材质静态几何合成少数 Mesh，直接减少渲染提交次数；**地形烘焙**让画面里的地面与角色、道具的高度采样使用同一份数据；**6m 路段细分**把长道路拆成不超过 6m 的小段，避免一条直路面横跨凹地或水池压平区。三项共同让室外 Draw Calls 从 **800+ 降到 200 以内**，并保证 **2K 高分辨率下流畅运行**与道路贴地。数字可用 `?stats=1` 复测；正式演示仍使用无参数的干净地址。

## 回答原则

- 先给结论，再给一个可验证的细节（文件、数字、命令）
- 不念稿，不堆形容词
- 被问到没做的：直接说“没做，原因是……”
- 被问到 AI：说清“AI 做了什么、人改了什么”，不要笼统
