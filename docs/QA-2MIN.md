# QA 2 分钟提纲

> 6 个问题，每个 20 秒左右。用英文答，回答里只放能验证的事实；不会的就承认，别编。
> 演示脚本见 `DEMO-SCRIPT.md`。

## 1. 这是什么？

> It's a browser-based 3D campus sandbox. You play as a dragon, walk into Teaching B, attend a class, get caught by the principal if you walk with your phone, and respawn from a GTA-style map.
>
> 中文要点：浏览器 3D 校园沙盒；龙主角；上课/手机/追逐/死亡选点四个循环。

## 2. 校园是怎么做的？

> The campus uses real OpenStreetMap footprints — 350 buildings, 43 of them named, including Teaching B and the library. Facades, windows and asphalt are generated procedurally with CanvasTexture, so there are no external texture files and it runs offline.
>
> 中文要点：OSM 真实轮廓；立面/路面程序化生成；离线可跑。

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

> Three layers: a data validator for anchors, doors and lines; nine automated bit tests for the state machine and death rules; and manual playtests on the demo route. The test log is in `docs/test-log.md`.
>
> 中文要点：数据体检 + 9 组自动测试 + 人工试玩；记录在 test-log。

## 7. 如果还有时间？

> A fuller street-level pass on the entrance forecourt, unique props for the other seven classrooms, and more playtest evidence. We deliberately stopped at the demo loop instead of building eight full classrooms.
>
> 中文要点：入口前场的街道细节、其余 7 间教室各自的道具、更多试玩记录；先保演示闭环，不铺八间完整课程。

## 回答原则

- 先给结论，再给一个可验证的细节（文件、数字、命令）
- 不念稿，不堆形容词
- 被问到没做的：直接说“没做，原因是……”
- 被问到 AI：说清“AI 做了什么、人改了什么”，不要笼统
