# 演示脚本（6 分钟）

> 评分规则：**5–7 分钟都是满分**，以 6 分钟为基点，差 1 分钟以上才开始扣分。
> 所以目标不是“撑满”，是**稳在 5:50–6:10**。低于 5:20 显得没内容，高于 7:00 直接进扣分区。
>
> 现场用 Chrome 全屏，提前打开 **`http://127.0.0.1:4181/`**（生产构建，比 dev 快）。
> 演示地址必须是**干净地址**：不要带 `?stats=1`、`?dbg=1`；这些只给测试用。
> 时间都是大概，按现场节奏微调；每个检查点必须对齐。

## 开场前 30 秒

- 关掉无关窗口，F11 全屏
- 确认声音开着（警报、脚步）
- 手放在 `R` 上：崩了按 R 回出生点
- 确认地址栏是 `4181/` 结尾，**没有 `?stats=1`**（右下角不应该有性能面板）

## 分镜

| 时间 | 画面 | 操作 | 讲解（英文，一句就够） |
|---|---|---|---|
| 0:00 | 首屏 CAMPUS 标题卡 | 点一下进入 | "This is CUHK-Shenzhen, rebuilt from OpenStreetMap data." |
| 0:10 | 龙站在教学楼 B 前，一个主入口，左上雷达 | 停 2 秒，让镜头站稳 | "One main entrance leads into the Teaching B corridor; eight classrooms open off it." |
| 0:20 | 走进主入口、长走廊，门牌 01–08 | 按住 `W` 走进去 | "One entrance, one corridor, eight door plates. This is Teaching B." |
| 0:50 | 01 班门口 | 按 `E` 进门 | "Room 01 is where the demo starts." |
| 0:55 | 教室，眨眼醒来 | 不操作，等 2 秒 | "You fell asleep in class. This is how you wake up." |
| 1:10 | 讲台后的老师点名，三选一 | 按 `3` 答对 | "The teacher behind the podium runs roll call. Only one of these is something Principal Xu actually said." |
| 1:30 | `Correct. Class dismissed.` | 等字幕走完 | "Correct. Class dismissed." |
| 1:45 | 三个同学留在教室 | 走近鲸鱼娘按 `E`，聊一句 | "After class, three classmates stay. Each has a line." |
| 2:05 | 奶龙（3D 坐姿低模） | 走近按 `E` | "This one is a 3D low-poly classmate now." |
| 2:20 | 奶蛙（3D 坐姿低模） | 走近按 `E`，然后停 | "Same data, three different characters." |
| 2:35 | 教室内自由视角 | 拖动鼠标环视 | "Indoor camera is fixed; the mouse only looks around." |
| 3:00 | 回到走廊 | 走到门口按 `E` 出门 | "Doors and anchors connect everything." |
| 3:15 | 主题教室巡礼 | 进最近的一间（音乐室/考场），停 10 秒 | "The other seven rooms are generated from the same data." |
| 3:45 | 回到校园 | 出门，站到空地 | "Back outside." |
| 3:55 | 举手机走路 | 按 `Tab`，按住 `W` 走 | "Phone out while walking. This is the rule we all know." |
| 4:10 | 校长从前面出现 | 继续走两步，**停下** | "Four seconds later, here he comes." |
| 4:25 | 被抓住，震屏 | 不操作 | "Caught." |
| 4:35 | 黑屏 `CAUGHT` | 等 1 秒 | "GTA-style death screen." |
| 4:45 | 左上地图放大、四个锚点 | 鼠标点一个锚点，再点一次确认 | "Only the map stays lit. You choose where to wake up." |
| 5:00 | 醒来，回到校园 | 等淡入 | "Same wake-up, full version." |
| 5:15 | 常驻雷达 + 8 门 | 站定，转镜头 | "The map is drawn from the same world data as the scene." |
| 5:35 | 系统讲解 | 不操作 | "Every event is one JSON entry; adding a rule does not touch the engine." |
| 5:50 | 收尾 | 面向教学楼 B | "One campus, eight rooms, two loops. That's the demo." |
| 6:00 | 结束 | 停 2 秒再切窗口 | — |

## 检查点（必须对齐）

| 时间 | 必须已经发生 | 落后怎么办 |
|---|---|---|
| 2:00 | 答完题、开始聊天 | 聊天只聊一人 |
| 3:15 | 已经出教室 | 跳过主题教室，直接去手机 bit |
| 5:00 | 已经死亡选点并醒来 | 用 `?screen=mapselect` 直接进选点 |
| 5:50 | 开始收尾 | 砍掉系统讲解，一句话收 |

## 时间偏差处理

- **落后 20 秒**：跳过主题教室巡礼
- **落后 40 秒**：聊天只聊鲸鱼娘一人
- **落后 60 秒**：手机追逐改成地址加 `?bit=phone_walk`，落地自动触发
- **领先 30 秒**：打开手机展示五个应用，或再看一间主题教室
- **超过 6:40**：不要临场加内容，直接收尾

## 翻车兜底

| 情况 | 动作 |
|---|---|
| 卡住 / 黑屏不恢复 | 按 `R` |
| 想直接演手机 bit | 地址加 `?bit=phone_walk` |
| 想直接看死亡选点 | 地址加 `?screen=mapselect` |
| 想直接进教室 | 地址加 `?anchor=a_classroom` |
| 帧率不稳 | 地址加 `?demoSafe=1`（像素比 1、阴影 1024、关抗锯齿）后重载 |
| WebGL 崩了 | 关掉标签页重开 `4181/`；仍不行就改用 `5181/` 的 dev |

## 讲解要点（挑 3 条，别念稿）

1. **一个循环**：做不该做的事 → 星 +1 → 被追 → 黑屏 → 地图选点重生。
2. **一个系统**：所有事件都是 `bits.json` 里的一份配置，加新事件不改代码。
3. **一个取舍**：室外用真实 OSM 轮廓，室内用传送房间，换来 6 分钟里没有赶路。

## 排练要求

- 至少连演 3 遍，每遍掐表，目标 **5:50–6:10**
- 低于 5:20：加一间主题教室或手机应用展示
- 高于 6:40：砍主题教室和系统讲解
- 每次排练后把卡点写进 `docs/test-log.md`
