# 演示脚本（高分导演版 6:00）

> 评分规则：**5–7 分钟都是满分**。本版标准路线精确排为 **6:00**，排练与正式演示必须落在 **5:50–6:05**；低于 5:50 不结束，高于 6:05 立即进入最后一句。
>
> 导演原则：**镜头一直在给信息，嘴里一直有结论**。四次打卡只等卡片入场和序号可读，不傻等淡出；转场边走边讲，不插入同学聊天、其他教室巡礼或手机应用展示。
>
> 现场用 Chrome 全屏，提前打开 **`http://127.0.0.1:4181/`**（生产构建，比 dev 快）。地址必须干净，不带 `?stats=1`、`?dbg=1`。

## 开场前 30 秒

- 关掉无关窗口，F11 全屏，确认声音开启，能听见快门、警报与脚步。
- 手放在 `R` 上：崩了按 `R` 回出生点；正式路线不要用 `R` 代替进门或追逐。
- 确认地址栏是 `4181/` 结尾，右下角没有性能面板。
- 点进首屏后确认出生点为百万大道东北广场：正面是 90°「Teaching B」金属西门，左侧可见行草木牌。
- 看右上角 WANTED 下方是否出现 **`地标打卡 0/4`**；没有就先重载，不带病开演。

## 分镜

> 下表从 0:00 到 6:00 共 360 秒。每次按 `E` 打卡前，以独立的「按 E 打卡拍照」提示为准；看到门、NPC 或上课提示时，不抢它们的交互。

| 时间窗 | 画面 | 操作与镜头 | 讲解（英文，一句就够） |
|---|---|---|---|
| 0:00–0:06 | 首屏 CAMPUS 标题卡 | 点一下进入，立即给正门全景 | "This is CUHK-Shenzhen, rebuilt from OpenStreetMap data." |
| 0:06–0:18 | Teaching B 90° 金属西门头与行草木牌同框 | 站稳 2 秒看门头，小幅左移镜头到木牌 | "Teaching B's west gate meets Million Avenue at ninety degrees." |
| 0:18–0:28 | **打卡 1，木牌实景，拍立得显示 `1/4`** | 靠近木牌，出现独立提示后按 `E`；看清真实截图、`1/4` 与徽章变化即走 | "Our first landmark becomes a live Polaroid, captured directly from the WebGL frame." |
| 0:28–0:40 | 西门进入翻新走廊；海报、窗景与 01–08 门牌连续掠过 | 门前按 `E`，进走廊后匀速推进，镜头左右各扫一次，不逐间停 | "Inside, a renovated corridor connects eight numbered classrooms with posters and window views." |
| 0:40–0:55 | 进入翻新后的 01 班；AIE1101 投影大屏与队友 3D 同学模型同框 | 01 门口按 `E`，进门停在能同时看到大屏和同学的位置 | "Room 01 combines our AIE1101 projection screen with our teammates' 3D classmates." |
| 0:55–1:08 | 投影大屏特写后拉回教室全景 | 先推大屏，再缓慢横移带到 3D 同学，不碰无关道具 | "The classroom is a playable scene, not a static backdrop." |
| 1:08–1:30 | 老师点名，三选一，答题正确 | 等题目完整出现，按 `3`；答案反馈出来后立即收束 | "Roll call turns a campus routine into a short interactive challenge." |
| 1:30–1:45 | `Correct. Class dismissed.`，退回走廊并出西门 | 门口按 `E`，走廊出口再按 `E`；移动时说完，不停下等字幕 | "Correct. Class dismissed. Now we return to the outdoor loop." |
| 1:45–2:15 | **打卡 2，百万大道回纹广场与正对西南的 `2026 I♥CUHKSZ`，显示 `2/4`** | 出楼沿最短路线到雕塑打卡点；先让雕塑正面与回纹铺装同框，再按 `E` | "The 2026 I♥CUHKSZ sculpture anchors the patterned granite plaza on Million Avenue." |
| 2:15–2:45 | **打卡 3，图书馆 45° 入口、18 级台阶与弧形橙窗悬挑，显示 `3/4`** | 走上 18 级台阶，到入口打卡点回望台阶，再抬镜头带橙窗悬挑后按 `E` | "Eighteen walkable steps lead to the library's forty-five-degree entrance and curved orange overhang." |
| 2:45–3:30 | **打卡 4，95m 镜面水池、L 形国旗走廊与 `Welcome` 紫幅，显示 `4/4`** | 到水池与走廊同框的位置按 `E`；随后停 3 秒看实时倒影，等金色 `4/4 ✓` 与完成提示出现 | "The ninety-five-meter mirror pool reflects the L-shaped flag corridor and its purple Welcome banner in real time." |
| 3:30–3:42 | 回到百万大道开阔路段，手机举起，1 星校长追逐启动 | 走最短路线回无障碍路面，按 `Tab`，再按住 `W`；不要原地等校长 | "Walking with the phone breaks the rule and triggers a one-star principal chase." |
| 3:42–4:02 | **第一段追逐：规则深度秀** | 保持可控距离后冲刺回 Teaching B，西门按 `E` 进楼；不要主动送抓 | "We can break line of pursuit by escaping indoors, without clearing the wanted star." |
| 4:02–4:15 | 教学楼内安全，校长脱离追逐；右上警星仍在 | 入门后停 2 秒，明确给到「校长消失但 1 星保留」的 HUD 证据，再继续 | "The chase stops, but the wanted state survives the transition." |
| 4:15–4:30 | **第二段追逐：节目效果高潮** | 从同一西门出去，再次按 `Tab` 看手机；这次不逃跑，给校长直线抓捕路线 | "This time we keep walking with the phone and accept the consequence." |
| 4:30–4:43 | 校长抓住玩家，震屏后黑屏 `CAUGHT` | 不连按按键，让抓捕、震屏和 `CAUGHT` 完整播完 | "Caught. The same rule now closes the loop with a real consequence." |
| 4:43–5:05 | GTA 风格航拍地图选点，重生回图书馆 | 等地图稳定，直接选图书馆锚点并确认；淡入后轻转镜头，让水池重新入镜 | "On this GTA-style map, we choose the library anchor and wake up beside the pool." |
| 5:05–5:20 | 图书馆重生画面；金色 `地标打卡 4/4 ✓` 与保留的警星同框 | 站定 2 秒，缓慢转镜头确认世界状态连续，不再触发新事件 | "The world keeps our completed landmarks while the respawn system restores control." |
| 5:20–5:39 | 校园实景背景上的技术架构与团队分工总结 | 不操作，用一句话同时收架构和分工 | "With Three.js r169, Vite 5 and native ESM, one shared coordinate contract connects scene and gameplay; our team split world building, interaction and QA, then integrated the full loop." |
| 5:39–5:56 | 自由定镜：水池倒影、图书馆弧窗或 Teaching B 西门三选一 | 选当前最稳、最干净的构图，微调一次后停住，不再跑图 | "Four landmarks, two chases, one living campus." |
| 5:56–6:00 | 最后 2 秒静止定镜 | 说完立即停手，6:00 切窗口 | "That's the demo." |

## 检查点（必须对齐）

| 时间 | 必须已经完成 | 落后怎么办 |
|---|---|---|
| 0:40 | 木牌 `1/4`，并看过 90° 门头、走廊海报窗景与 01–08 门牌 | 走廊只扫镜头，不念八间主题，不补第二张照片 |
| 1:45 | 01 班大屏与 3D 同学入镜，点名答对，已从同一西门出楼 | 答完直接走，砍掉教室全景停顿 |
| 2:15 | 2026 雕塑 `2/4` | 只保留雕塑正面与回纹广场同框，不绕雕塑环拍 |
| 3:30 | 图书馆 `3/4`、水池国旗走廊 `4/4`，金色完成徽章已出现 | 水池只停 3 秒；不得删台阶或实时倒影 |
| 4:15 | 第一段追逐已甩进 Teaching B，且警星仍保留 | 不回头找校长，直接展示 HUD 后出门开始第二段 |
| 5:05 | 第二段已被抓，并已在地图选图书馆完成重生 | 不比较其他锚点，不在地图上停留讲解 |
| 5:50 | 已开始最后收束 | 架构与分工压成一句，最迟 6:05 结束 |

## 时间偏差处理

- **领先约 10 秒**：在 `4/4` 水面倒影多停 5 秒，在最终自由定镜多停 5 秒；不增加新路线。
- **落后约 10 秒**：压缩 0:55–1:08 的教室横移和 5:05–5:20 的状态展示；四次打卡、双段追逐与地图重生都不能删。
- **预计低于 5:50**：在门头、18 级台阶顶端、水面倒影各补 3 秒定镜，不要靠重复打卡或同学聊天拖时。
- **预计高于 6:05**：5:50 前进入最后一句，取消额外定镜；不要靠加速跑动牺牲画面稳定性。
- **拍立得节奏**：每次只看清新截图和 `x/4` 就转场，卡片会自行淡出；第四张例外，必须等完成提示出现。

## 翻车兜底

| 情况 | 动作 |
|---|---|
| 卡住 / 黑屏不恢复 | 按 `R` |
| 想直接演手机 bit | 地址加 `?bit=phone_walk` |
| 想直接看死亡选点 | 地址加 `?screen=anchors` |
| 想直接进教室 | 地址加 `?anchor=a_classroom` |
| 帧率不稳 | 地址加 `?demoSafe=1`（像素比 1、阴影 1024、关抗锯齿）后重载 |
| WebGL 崩了 | 关掉标签页重开 `4181/`；仍不行就改用 `5181/` 的 dev |

## 讲解要点（挑 3 条，别念稿）

1. **一个真实轴网**：室外核心区采用 42.25° OSM 斜向轴网；Teaching B 门头与大道成 90°，图书馆入口形成 45° 关系，95m 水池沿用真实岸线多边形。
2. **两个可玩循环**：四景实时拍立得打卡形成探索 loop；看手机、校长追逐、`CAUGHT` 与地图重生形成规则 loop，第二段追逐专门展示后果。
3. **一个数据系统**：事件由 `bits.json` 配置驱动，场景、雷达和复活地图共享同一份世界数据；Three.js r169 + Vite 5 + 原生 ESM 保持纯离线运行。

## 排练要求

- 至少连演 3 遍，每遍掐表；标准版为 **6:00**，每遍实际结束必须落在 **5:50–6:05**。
- 每遍核对四个序号严格为 `1/4`、`2/4`、`3/4`、`4/4`，截图必须是当场画面，第四张后出现 `港中深下园四景打卡完成！`。
- 单独排练双段追逐：第一段必须「甩掉校长但保留警星」，第二段必须「被抓并进地图重生」，不能演成两次相同结果。
- 每次排练后把各检查点实际时间、打卡序号、追逐结果与总时长写进 `docs/test-log.md`。
