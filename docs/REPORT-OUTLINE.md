# 期末报告骨架

> 先占位，演示后补内容。每节标了证据文件，别写“我们觉得”。

## 1. 项目概述

- 一句话：浏览器 3D 校园沙盒，把校园规则做成可玩的循环。
- 演示流程：校园 → 走廊 → 01 班 → 手机追逐 → 死亡选点。
- 证据：`docs/DEMO-SCRIPT.md`

## 2. 技术方案

| 层 | 做法 | 文件 |
|---|---|---|
| 渲染 | Three.js r169 + WebGL2，ACES，阴影 2048²/±75m | `src/main.js` |
| 场景 | OSM 真实轮廓 + 程序化立面/路面 | `src/campus/world/` |
| 玩家 | 第三人称龙、冲刺/跳跃、胶囊碰撞 | `src/campus/player/` |
| 交互 | 五态状态机 + `bits.json` 数据驱动 | `src/core/`、`src/bits/` |
| UI | HUD、SVG 雷达、像素手机 | `src/ui/` |

## 3. 分工与协作

- A：3D 场景、玩家、相机、NPC、交互代码
- B：UI、数据、文案、文档、测试、构建
- 协作：`git pull --rebase`、每日推送、文件边界（`src/ui/phone.js` 与 `index.html` 手机样式归 B）

## 4. AI 使用

- 素材：`docs/AI-LOG.md`，按“让 AI 做什么 / 产出落在哪 / 人改了什么”写
- 结论：AI 写代码和程序化贴图，人负责范围、取舍、调参与验收
- 不要写“用了 AI 辅助”这种空话

## 5. 测试与证据

| 层 | 命令/文件 | 结果 |
|---|---|---|
| 数据体检 | `npm run validate` | 7 锚点 / 3 门 / 2 bit / 29 台词 |
| 逻辑测试 | `node scripts/test-bits.mjs` | 9 组通过 |
| 构建 | `npm run build` | 通过 |
| 性能 | `docs/PERF-TEST.md` | 待 A/B 结果 |
| 试玩 | `docs/test-log.md` | 待 3 人记录 |

## 6. 演示

- 6 分钟脚本：`docs/DEMO-SCRIPT.md`
- QA：`docs/QA-2MIN.md`
- 翻车兜底：`?demoSafe=1`、`?anchor=a_classroom`、`?bit=phone_walk`

## 7. 反思

- 做对的：先锁演示闭环，再补内容；数据驱动让加事件不改引擎。
- 没做好的：校园真实感起步晚；坐标审计拖到演示前。
- 如果重来：第一周就做坐标审计和入口前场。

## 8. 附录

- 素材与许可：`CREDITS.md`
- 参考拆解：`docs/UI-REFERENCE-NOTES.md`
- 坐标审计：`docs/COORD-AUDIT.md`
