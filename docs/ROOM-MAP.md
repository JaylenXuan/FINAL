# 8 间教室门牌与标志物

> 门牌文案由 B 维护；位置、编号映射和 `roomThemes` 由 A 保证一致。
> 01 班已有讲台和老师；其余 7 间目前主要靠配色区分，标志物是 P1。

| 门牌 | 实际 id | 短名（仅本文档用） | 英文名 | 中文 | 标志物建议 | 现状 |
|---|---|---|---|---|---|---|
| `ROOM 01 · HOMEROOM` | `classroom` | homeroom | Homeroom 01 | 01 班教室 | 讲台 + 老师 + 黑板字 | 有 |
| `ROOM 02 · EXAM HALL` | `classroom_2` | exam | Exam Hall | 02 考场 | 座位号牌 + 挂钟 + 监考桌 | 配色 |
| `ROOM 03 · STUDENT CLUB` | `classroom_3` | club | Student Club | 03 社团活动室 | 活动海报板 + 折叠桌 | 配色 |
| `ROOM 04 · SCIENCE LAB` | `classroom_4` | lab | Science Lab | 04 实验室 | 实验台 + 器材柜 | 配色 |
| `ROOM 05 · QUIET STUDY` | `classroom_5` | study | Quiet Study | 05 自习室 | 书架 + 台灯 | 配色 |
| `ROOM 06 · MUSIC ROOM` | `classroom_6` | music | Music Room | 06 音乐室 | 立式钢琴 + 谱架 | 配色 |
| `ROOM 07 · ART STUDIO` | `classroom_7` | art | Art Studio | 07 美术室 | 画架 + 颜料台 | 配色 |
| `ROOM 08 · MEETING ROOM` | `classroom_8` | meeting | Meeting Room | 08 会议室 | 长桌 + 投影幕 | 配色 |

门牌已实现：`y = 11.03`、`z = -124.04`，世界 `x` 从 `-156.50` 到 `-126.90`，编号严格按 `roomThemes` 顺序。
**代码里只有 `classroom_N` 这一列是真的**；短名只用于本文档和口头沟通，写数据时不要用短名。

## 门牌规格

- 牌面约 `0.30 × 0.18m`，深色底 + 浅色字
- 位置：门框上方或门侧，中心离地约 `2.3m`
- 编号必须与 `roomThemes` 数组顺序一致，01–08 不可错位
- 文案只用英文大写 + 房间号，中文留给字幕和 UI

## 数据约定

A 给坐标时按这个格式：

```json
{ "room": "classroom_6", "short": "music", "doorPlate": "ROOM 06 · MUSIC ROOM", "prop": "piano", "pos": [x, y, z], "rotY": 0 }
```

`room` 必须用 `classroom_N`；`short` 只是给人看的，不参与匹配。

B 负责把 `doorPlate` 写进 `lines.json` 或门牌 CanvasTexture，不再手写第二份文案。

## 已落地数据

- `docs/P1-LANDMARKS.json`：7 间教室标志物，全部用 `classroom_N`；已核对每间原点 `5000 + i*18`、`z=5000`，位置都在房间内，未压课桌/讲台。
- **3D 已实现**：`data/landmarks.json` + `src/world/landmarks.js`，7 件道具已进场景（exam_clock / sofa / lab_bench / bookshelf / piano / easel / projector_screen）。
- 门牌由 `roomThemes.doorPlate` 生成；缺失时回退 `ROOM 0N`，不会出现空门牌。
