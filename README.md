# DSH-Angelica-phms — Angelica DSH 插件（V1.0）

> 当前版本：1.0.0；内部包名与插件 ID 保持 `dsh-angelica`，兼容既有 DSH 链接安装；数据库 schema v6；25 个 Agent 工具；周报内容 schema v3（兼容读取 v1/v2）。以下保留各历史阶段的实施与验收记录。

状态：**M1 数据层已实现、M2 ios-sync 已验收、M3 业务层与 UI-4 已在测试 profile 验证并迁移生产库**（2026-12-21）。已在隔离的 DSH profile `angelica-m1` 中安装并加载成功；2026-12-20 23:50 已备份真实 desktop profile，并将插件安装到真实 profile `desktop`（2026-12-20 23:54 重启后已验证加载，7 个工具进入请求工具清单）；2026-12-21 已加入 DSH `Config`、`ctx.interval` 定时器能力验证与 91 项 iOS 特征目录自动 seed（构建/冒烟/测试 profile 通过）；2026-12-21 00:43 重启后真实 desktop DSH 已加载，生产库自动 seed 91 个 active concepts；2026-12-21 已实现 M2 ios-sync 初版（watch.db 全特征增量入库、schema v2，测试 profile 与 Docker cp 路径验证通过）；2026-12-21 01:07 真实 desktop 重启加载 M2，生产库 schema v2 并首次导入 3485 条观测。UI 设计初稿已完成（`../docs/设计-20261221-DSH-UI增量设计.md`）；2026-12-21 已实现 UI-0（Host `/api/angelica/ping`、侧栏 Angelica 入口、主页骨架与三个占位页、页面/可视化/Widget 注册表，客户端版本 0.2.0），测试 profile 构建、冒烟与浏览器自动化验证通过；用户已于 2026-12-21 重启确认真实 desktop UI-0 正常。2026-12-21 按所有者提供的视觉方向（参考 iOS 18，允许按项目理解调整）实现 UI-1，版本 0.3.0：真实数据驱动的数据概况、同步状态与手动同步、观测趋势（7/30/90 日）、最近观测（搜索/排序/展开）、模块拖拽排序与 localStorage 持久化、紧凑顶栏、深浅色与响应式；新增 Host `/api/angelica/status`、`/api/angelica/sync`、`/api/angelica/trend`、`/api/angelica/polling`；构建、类型检查、冒烟与测试 profile 真实 Chrome 验证通过，真实 desktop 待重启加载 UI-1。M2 ios-sync 已完成验收（2026-12-21）：按当前 hime2trail 日聚合口径重算 214/214 匹配；`hime2trail-daily` 已禁用，生产轮询开启，`angelica-daily-backup` 每日 04:45 备份主库；验收记录见 `../docs/M2-验收-20261221.md`。2026-12-21 已实现 UI-2 数据浏览器，版本 0.4.0：Host 新增只读 `/api/angelica/concepts`、`/api/angelica/observations`，客户端数据页支持概念/观测搜索、筛选、排序、分页与详情抽屉；构建、类型检查、冒烟与测试 profile 真实 Chrome（`.m1/ui2-check.mjs`）验证通过；真实 desktop 待重启加载 UI-1/UI-2。2026-12-21 已实现 UI-3，版本 0.5.0：健康概览重构（左侧档案/昨日回顾/同步，右侧数据概况/指标目录覆盖度/近 7 个完整日/趋势/最近观测），新增主页面设置/诊断页与只读 `/api/angelica/profiles`，`/api/angelica/status` 增加档案、最新观测、观测来源和观测范围字段（多档案接口预留）；构建、类型检查、冒烟与测试 profile 真实 Chrome（`.m1/ui3-check.mjs`）验证通过；生产 desktop 后续已重启确认 0.6.0（含 UI-4/版面调整），PHA Stage 1 工具已加载；健康教练 agent preset 需再次重启 DSH 加载。

2026-12-21 已实现 M3 业务层与 UI-4，版本 0.6.0：schema v3、来源优先级按日选源、17 个新 concepts，旧健康足迹已迁入生产主库（1,270 条旧指标→1,171 行/1,173 条观测，99 条同源重复跳过；foods 6,666、diet 62 餐/176 项、35 条训练记录）；新增业务 API 与「饮食」「锻炼」页面（手动记录/删除、Apple Watch 训练参考）。测试 profile 上 typecheck/build、smoke、`.m1/ui4-check.mjs` 通过；生产迁移 15/15 校验通过，备份已验证。生产 desktop 已重启确认 0.6.0（含 UI-4/版面调整）；PHA Stage 1 工具已加载；健康教练 agent preset 需再次重启 DSH 加载；详见 `../docs/M3-验收-20261221.md`。

2026-12-21 已实现 PHA 解读层 Stage 1，版本保持 0.6.0、schema v3：新增 3 个只读分析工具（`angelica_analyze_metric_stats`、`angelica_analyze_metric_correlation`、`angelica_analyze_weekday_pattern`），从 observations 按本地日聚合、来源优先级选源与同源配对，输出样本量、数据充足性、来源构成与参考阈值；未新增 HTTP/DB 表/UI/依赖，工具总数 7→10。`npm run typecheck && npm run build`、`.m1/smoke-angelica.mjs` 及 `.m1/pha-stage1-check.mjs`、`.m1/pha-stage1-edge-check.mjs`、`.m1/pha-stage1-real-check.mjs` 均通过；本轮未改生产库或生产 profile，所有者后续已重启加载 PHA Stage 1 工具。详见 [PHA 阶段 1 验收记录](../docs/PHA阶段1-验收-20261221.md)。

2026-12-21 已实现健康教练 agent preset 与评估集，版本保持 0.6.0、schema v3：在 `cordis.patch.yml` 增加 `preset-angelica-health-coach`（config id `angelica-health-coach`，名称「健康教练」）preset，persona 长提示词 + compaction，不新增文件/shell/网络工具；提示词要求先用真实数据工具、说明日期/时区/来源/样本量/充足性、缺失不补 0、相关非因果、阈值非诊断、写入前确认。隔离测试 profile 9 个真实 Web 端到端用例 9/9 通过，测试库 108 concepts/4,666 observations 未变；测试服务已停止、测试 profile 凭据已恢复，生产库未写入；生产 desktop 需再次重启 DSH 加载该 preset。详见 [健康教练验收记录](../docs/健康教练-验收-20261221.md) 与 [健康教练评估集](../docs/健康教练-评估集-20261221.md)。

2026-12-21 已实现 UI-5 第一阶段——健康教练聊天弹窗，版本保持 0.6.0、schema v3：在 Angelica 顶栏新增「健康教练」入口，打开本地聊天弹窗；通过 DSH 客户端 Session API 创建 `agentPreset: 'angelica-health-coach'` 的会话，支持流式回复、工具处理进度、停止、错误提示、关闭后重开保留上下文、「新对话」、轻量 Markdown/表格；仅显示 `source.kind === 'user'` 的用户消息（过滤 runtime-context）。新增 `src/client/health-coach.ts`、`health-coach-chat.tsx`，更新 `app.tsx`、`ui.tsx`、`index.tsx`、`styles.ts` 与 `package.json`（`dsh.client.inject` 增加 session-controller）；无新增依赖、HTTP 路由或数据库表。隔离测试 profile 真实 Chrome 端到端 13/13、布局 9/9 通过，测试库 108 concepts / 4,666 observations 未变；测试服务已停止、测试 profile 凭据已恢复，生产库未写入；生产 desktop 需再次重启 DSH 加载健康教练 preset 与聊天弹窗。详见 [聊天弹窗验收](../docs/健康教练-聊天弹窗-验收-20261221.md) 与 [证据](../docs/evidence/health-coach-chat-20261221.json)。

2026-12-22 已将 UI-5 第一阶段从聊天弹窗迭代为健康教练右侧教练栏，版本保持 0.6.0、schema v3：顶栏「健康教练」按钮切换 Angelica 内右侧可收起教练栏，桌面与数据主视图并排（无模态/暗背景），≤1279px 为右侧抽屉、≤600px 为全宽；切换目录保持会话，关闭重开保留当前会话；复用 DSH 客户端 Session API 与 `agentPreset: 'angelica-health-coach'` 会话。隔离测试 profile 真实 Chrome 28 项核心断言全部通过（1440/900/560、深浅色、真实对话、测试库 108 concepts / 4,666 observations 未变、控制台 0 诊断）；构建 `lib/client.js` 494,957 字节。测试服务已停止、测试 profile 凭据已恢复，生产库未写入；生产 desktop 需重启 DSH 加载新客户端（上一阶段健康教练入口已可见）。详见 [右侧教练栏验收](../docs/健康教练-右侧教练栏-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-rail-20261222.json)。

2026-12-22 后续已为健康教练右侧教练栏增加「对话 / 历史记录」选项卡，版本保持 0.6.0、schema v3：历史记录读取 DSH 客户端会话列表，仅列 `agentPreset: 'angelica-health-coach'`、非 `subagent`、非 `blank` 的会话，按更新时间降序显示标题、时间、当前和运行中标记；点击历史项可切回旧对话，新对话后旧会话仍保留，空白新会话暂不显示。隔离测试 profile 真实 Chrome 专项 13/13 项核心断言通过，原有侧栏回归 28/28、控制台 0 诊断；测试库 108 concepts / 4,666 observations 未变。构建 `lib/client.js` 507,621 字节。测试服务已停止、测试 profile 凭据已恢复，生产库未写入；新的客户端需重启 DSH 加载。详见 [历史记录验收](../docs/健康教练-历史记录-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-history-20261222.json)。

2026-12-22 后续已实现目标管理 MVP、Host 工具级写入确认门禁与刷新后健康教练会话恢复，版本保持 0.6.0、schema v3：新增「更多 → 目标」页面和 `/api/angelica/goals` 的 GET/POST/PATCH/DELETE；目标进度只从真实 observations 计算，按日最高优先级来源与概念聚合（日/ISO 周/自然月/自定义），缺失日不补 0，观测日覆盖率不足 80% 标记样本不足。健康教练新增 `angelica_list_goals`、`angelica_create_goal`、`angelica_update_goal`（工具总数 13）；健康教练会话中的 Angelica 写工具由 Host `tools/pre-execute` 审批，读取/分析工具放行，审批卡位于右侧教练栏且拒绝不落库；刷新页面后从 localStorage 恢复上次健康教练会话（会话列表就绪后校验 preset/非 subagent，不自动打开教练栏）。隔离测试 profile 真实 Chrome + 真实模型验证：目标 API 87/87、目标 UI 29 项核心断言、写入确认门禁 27 项核心断言、健康教练目标/恢复 60 项核心断言（三项浏览器专项各另有 1 项诊断检查通过）、健康教练评估 fresh 9/9、侧栏回归 28 项核心断言、历史记录回归 13 项核心断言通过；测试库 4,666 observations / 108 concepts 未变（清理门禁测试观测 4,667 后）。构建 `lib/client.js` 571,256 字节；无新增依赖、无 schema 变更。生产库未写入，生产 desktop 需重启 DSH 加载新客户端。详见 [目标管理与写入确认验收](../docs/目标管理-写入确认与会话恢复-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-goals-20261222.json)。

2026-12-22 已实现小米健康 CSV 直接导入并在生产应用，版本保持 0.6.0、schema v3：新增 `src/csv.ts`、`src/business/xiaomi-import.ts`、`scripts/import-xiaomi-csv.mjs` 与 `npm run import:xiaomi`。CLI 默认 dry-run（以 `VACUUM INTO` 临时副本执行），`--apply` 先备份真实主库，支持 fill-only 与 `--update-existing`；从 `Data_YYYYMMDD` 导出目录读取聚合、fitness、sport、profile 4 个 CSV，按既有日级/运动级口径写入规范化单位（睡眠/运动时长为分钟、距离为 km）并保留 `source=xiaomi` 与来源优先级 100；不导入原始高频明细和姓名/Uid/生日等身份字段。2026-12-22 对生产 `Data_20261222` 执行 `--apply --update-existing`：生成 1,470 observations / 45 sessions / 96 daily days，补缺 321 条、替换 2026-11-29 的 7 条旧值并 supersede 旧行、新增 12 个 sessions；生产 observations 4,660→4,988（active 4,981）、sessions 35→47、import_batches 9→10（batch 10），备份完整性与生产验证通过。生产 `watch_poll_enabled=0` 按用户要求保持关闭；后续 iWatch 新数据导入测试已完成（2026-12-22，批次 11 读取 253 行、新增 143 条、更新 5 条；第二轮读取 59 行无写入）。无需重启 DSH（CLI 直接写主库，`angelica_status` 即时可见）；无新增依赖，无 schema/HTTP/UI 变更。详见 [小米健康数据导入验收](../docs/小米健康数据导入-验收-20261222.md) 与 [小米 CSV 证据](../docs/evidence/xiaomi-csv-import-20261222.json)、[iWatch 新数据导入证据](../docs/evidence/iwatch-new-data-import-20261222.json)。

2026-12-22 后续已实现 UI-5A 会话头部入口与 UI-5B 工具结果卡片，版本保持 0.6.0、schema v3：在 DSH 会话头部注册「Angelica」打开面板与「同步」立即同步（并发保护，双击只发一次请求），并为 13 个 Angelica 工具注册 `tool.call.toolview` 自定义结果视图（状态卡、表格、目标卡、键值/错误/空结果回退）。隔离测试 profile 真实 Chrome + CDP 在 7 个历史会话上 27 项核心断言全部通过、控制台 0 诊断；该轮 11/13 工具已有真实结果覆盖（缺 `angelica_add_concept`、`angelica_review_concept` 的真实调用）；同日后续补测这两个工具后合并覆盖 13/13，见 [指标概念新增与审核验收](../docs/健康教练-指标概念新增与审核-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-add-review-concepts-20261222.json)。测试库计数未变、生产库未写入、轮询保持关闭；生产 DSH 需重启加载新客户端。无新增依赖、无 schema/HTTP 路由变更；构建 `lib/client.js` 641,146 字节。详见 [会话头部与工具结果验收](../docs/健康教练-会话头部与工具结果-验收-20261222.md) 与 [证据](../docs/evidence/ui5-header-toolview-20261222.json)。

2026-12-22 P0 后续修复健康教练新建会话不进入 DSH 原生侧栏工作区的问题：创建会话改为先经 `workspaces.initializeDefault` 解析默认工作区，再向 `sessions.create` 传入 `workspaceId` 与 `agentPreset`；更新 `src/client/health-coach.ts`、`src/client/app.tsx`、`src/client/index.tsx`、`package.json`（`dsh.client.inject` 加入 workspace controller），无新增 npm 依赖、无 schema/HTTP 变更。隔离测试 profile 真实模型 E2E 重跑 59/59、3 次写入门禁审批、native 会话行无需临时 workspace 补录即可找到、8/8 张工具卡可见；构建 `lib/client.js` 642,042 字节。测试库回到 108 active / 4,666 observations 基线，测试凭据与 workspace 已恢复，测试服务已停止，生产库未由 P0 写入。P0-2 生产 iWatch 批次 12 与 iWatch 验收文档记录的 351 行待同步数据吻合，轮询关闭且未发现自动触发，高置信为手动同步（接口无请求级审计）。P0-3 生产 DSH 已于 2026-12-22 15:42 重启加载 UI-5A/UI-5B；P0 修复已随 2026-12-22 18:46 的生产重启加载，用户已于 2026-12-22 确认 P0 正常。详见 [P0 后续验收](../docs/P0-后续事项-验收-20261222.md) 与 [P0 证据](../docs/evidence/p0-follow-up-20261222.json)。

2026-12-22 后续实现健康教练侧栏拖拽调宽，版本保持 0.6.0、schema v3：在右侧教练栏左缘增加可拖拽手柄（320–720px，并排时主内容至少 520px，≤1279px 抽屉、≤600px 全宽且无手柄），支持键盘 ArrowLeft/ArrowRight/Home/End、双击恢复默认与 localStorage 持久化；复用 `.angelica-scroll` 的 ResizeObserver 自动切换 compact/tight 布局。隔离测试 profile 真实 Chrome headless + CDP 28/28 项通过、控制台 0 诊断；构建 `lib/client.js` 653,202 字节，无 API/schema/工具/依赖变更。测试服务已停止、调试脚本已删除、测试库计数未变；测试 profile workspace 保留空白测试会话（104→108）。生产 DSH 当前 host 启动于 18:46（P0 修复已加载并获用户确认），本次构建于 19:01，需再次重启 DSH 后加载。详见 [侧栏拖拽调宽验收](../docs/健康教练-侧栏拖拽调宽-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-rail-resize-20261222.json)。

2026-12-22 已实现 P1 健康教练原生对话与 DSH 设置，版本保持 0.6.0、schema v3：打开健康教练侧栏不再自动建会话；「新对话」先解析默认工作区，再通过 `uiWorkspace.openSession` 进入 DSH 原生 ChatView，历史/当前会话同样进入原生对话，右侧教练栏改为快速入口与最近会话摘要（保留拖拽调宽、`对话/历史记录` 页签与会话持久化）；新增 DSH 设置节 id `angelica`（order 40）显示同步、工具权限与诊断，轮询/写入权限经 Host `/api/angelica/polling`、`/api/angelica/write-tools` 写入 `app_settings`，保存前确认；工具写入门禁在只读设置下拒绝全部 Angelica 写工具，可写时所有会话仍逐次审批。隔离测试 profile 真实 Chrome headless + CDP 验证：原生对话/设置 16/16、主题/布局/键盘/陈旧草稿 11/11、侧栏回归 28/28、写入门禁单测 11/11（合计 66/66），浏览器异常/诊断 0，Host 重启后设置持久化通过；构建 `lib/client.js` 673,896 字节。测试库从 4,666 观测/9 批次增至 5,537/12（测试 profile 手动同步与首轮测试副作用），workspace 会话 108→112；测试服务已停止、测试凭据仍无模型 provider；生产库未写入，生产 DSH 当前 host 启动于 18:46:58，仍需重启加载 20:24:30 的 P1 构建。详见 [原生对话与 DSH 设置验收](../docs/健康教练-原生对话与DSH设置-验收-20261222.md) 与 [证据](../docs/evidence/p1-health-coach-native-settings-20261222.json)。

2026-12-23 P1 生产收尾：用户已于 2026-12-22 23:52:21 重启生产 DSH，当前 host PID 38540、Web GUI `http://127.0.0.1:64769`；P1 后端已加载，只读 `/api/angelica/status` 返回 HTTP 200、`writeToolsEnabled=true`、`pollingEnabled=false`，计数 5,941 观测 / 53 已观测特征 / 5 来源 / 13 批次 / 108 启用指标；`lib/client.js` 仍为 673,896 字节。生产 Web 根路径返回 401（需要启动令牌会话），本轮未用本地签名密钥或会话 cookie 绕过认证，未做生产登录态浏览器交互；隔离 profile 的页面验收仍为 66/66。本轮生产检查只读、未写入生产库、未重启生产进程。详见 [P1 生产加载收尾证据](../docs/evidence/p1-production-closeout-20261223.json) 与 [P1 验收记录](../docs/健康教练-原生对话与DSH设置-验收-20261222.md)。

2026-12-23 已实现健康档案基本信息手动编辑，版本保持 0.6.0、schema v3。按用户确认范围：年龄由出生日期自动计算，本轮只做基本信息，不开发多档案；姓名、性别、出生日期、血型在个人总览右侧「基本信息」卡片的编辑弹窗中维护，身高/体重/BMI 仍来自观测，通用健康指标手动录入仍未实现。Host 新增 `PATCH /api/angelica/profile`，写入 `app_settings` 的 `profile_basic`；`/api/angelica/status`、`/api/angelica/profiles` 与 `angelica_status` 工具返回新字段；校验姓名长度/类型、性别/血型枚举与出生日期格式/范围，空姓名回退「未设置」；档案编辑是用户直接写入，不受 Angelica 工具写入权限门禁。隔离测试 profile 真实 Chrome headless + CDP：基本信息 UI 7/7、API 16/16、工具 8/8，P1 回归 16/16、侧栏拖拽 28/28、写入门禁 11/11（合计 86/86），浏览器异常/错误日志 0，Host 重启后档案字段持久化通过；`lib/client.js` 685,704 字节，构建时间 2026-12-23 00:30:47 +08:00。测试服务已停止；测试库因伴随的 P1 回归手动同步由 5,537 观测/12 批次变为 5,626/13，workspace 会话 112→113；生产库未写入、生产 Host 未重启，当前生产 API 未出现扩展档案字段，需要用户重启后加载。详见 [健康档案基本信息验收](../docs/健康档案-基本信息-验收-20261223.md) 与 [证据](../docs/evidence/profile-basic-20261223.json)。

2026-12-23 已实现健康模块重构与日常自测，版本保持 0.6.0、schema v3、13 个工具、无新增依赖。健康页改为四卡片：日常活动、睡眠、日常自测、医疗入口；Apple Watch 为主数据，小米历史只读参考并可在活动/睡眠卡片切换；睡眠支持 Apple Watch 原生 `sleep_core` / `sleep_deep` / `sleep_rem` / `sleep_awake`，当前导出无分期时显示真实空态。日常自测支持体重、身高、体脂率、骨骼肌量、内脏脂肪等级与成对血压，写入 `source=manual` 观测，仅允许清单项目可改；新增 `GET/POST/PATCH/DELETE /api/angelica/self-test`，`/api/angelica/trend` 支持可选 `source` 过滤。自测卡片按最近手动体重/身高即时推导并标注 BMI，不落库。全部数据页新增全局统计，主导航移除顶层医疗、`数据浏览`→`全部数据`、`锻炼`→`运动`；概览与公式/评分暂缓，右侧栏本轮不变。隔离测试 profile 真实 Chrome headless + CDP：健康 UI 64/64、Host API 16/16，Host 重启持久化通过；浏览器异常 0、未预期错误日志 0（保留 1 条故意非法血压的预期 400）；`lib/client.js` 689,737 字节。测试服务已停止，生产库未写入；生产 Host 当前需重启 DSH 才能加载本次构建。详见 [健康模块重构与日常自测验收](../docs/健康模块重构与日常自测-验收-20261223.md) 与 [证据](../docs/evidence/health-hub-20261223.json)。

2026-12-23 后续已实现健康界面精简与可调布局，版本保持 0.6.0、schema v3、13 个工具、无新增依赖。UI 中不再显示 Xiaomi 来源与开发说明文字；Xiaomi 历史仍只读保存在库中，供 agent 与直接 API 查询；`npm run import:xiaomi` 与 `scripts/import-xiaomi-csv.mjs` 已停用。健康页四卡片支持鼠标/触控/键盘拖拽排序并持久化；个人总览与主内容区之间新增可拖拽调宽分隔条（适用于所有主内容页，左侧最小 280px、主区最小 420px、默认 40%，窄屏/compact 自动隐藏）；健康卡片随容器宽度在 600px 处切换单/双列。隔离测试 profile 真实 Chrome + CDP：UI 73/73、API 10/10，浏览器异常/错误日志 0；构建 `lib/client.js` 699,787 字节、SHA-256 `b55eca224ddb90a0852a6b467e020ca7106958c2585e0836a55e9439f3e2fc0a`。测试服务已停止，生产库未写入；生产 Host 启动于 02:21:51，本次构建于 03:21:53，仍需用户重启 DSH 加载。详见 [健康界面精简与可调布局验收](../docs/健康界面精简与可调布局-验收-20261223.md) 与 [证据](../docs/evidence/health-ui-redesign-20261223.json)。

2026-12-23 后续已恢复健康教练侧栏内嵌对话，版本保持 0.6.0、schema v3、13 个工具、无新增依赖。P1 曾把完整健康教练对话迁到 DSH 原生 ChatView，导致从侧栏打开历史/新对话时跳走、无法边看健康页边对话；本轮恢复侧栏内聊天、流式回复、工具进度/停止、轻量 Markdown、审批卡与输入区，新建/历史切换/关闭重开都留在侧栏，打开且无存储会话时自动创建，健康页保持同屏；保留拖拽调宽、页签与宽度持久化，不再自动调用 `openHealthCoachConversation`。隔离测试 profile 真实 Chrome + 真实模型：侧栏回归 28/28、历史切换 13/13、写入门禁 27/27，诊断 0；测试库清理后 5,626 观测；构建 `lib/client.js` 732,141 字节、SHA-256 `f8975751f44c976de4af78a862bfc752219a4694a26afded6077585988f6c732`。测试服务已停止、测试凭据已恢复；生产库未写入，生产 DSH 需重启加载新客户端。详见 [侧栏内嵌对话验收](../docs/健康教练-侧栏内嵌对话-验收-20261223.md) 与 [证据](../docs/evidence/health-coach-rail-chat-20261223.json)。

2026-12-23 后续已实现训练计划手动管理，版本保持 0.6.0、schema v3、13 个工具、无新增依赖。训练页的「管理计划」弹窗支持手动新建、编辑、删除训练计划及每日计划项（日期、标题、状态、计划分钟、内容、备注），导入/代理计划保持只读，计划项状态不会自动生成训练记录。隔离测试 profile 真实 Chrome headless + CDP：计划 API 54/54、计划 UI 31/31、既有 UI 宽回归 73/73，浏览器诊断 0；测试库清理后 108 active concepts / 5,626 观测 / 1 个原有 AI 计划。构建 `lib/client.js` 764,059 字节、SHA-256 `e0fff43377add898e3a481bf4ef81fbd2a2baafe98cb82e0527762569e28b211`。测试服务已停止、端口 53471 已关闭；生产库未写入、生产 DSH 未重启（Host PID 6576 启动于 22:07:32 +08:00，早于本次 22:36:22 +08:00 构建），需用户重启加载。详见 [训练计划手动管理验收](../docs/训练计划手动管理-验收-20261223.md) 与 [证据](../docs/evidence/training-plan-20261223.json)。

2026-12-23 后续已实现 AI 建议确认写入，版本保持 0.6.0、schema v3、15 个工具、无新增依赖。健康教练新增 `angelica_create_training_plan` 与 `angelica_create_diet_entry`，仅在现有 Host 审批卡点击「允许一次」后写入，拒绝不落库；来源固定为 `agent`、`batch_id=NULL`，不产生观察值或训练记录，也没有后台自动写入。新确认的 agent 无批次计划/饮食记录可继续编辑或删除，旧导入/带批次记录仍只读。隔离测试 profile：直接工具/门禁 24/24、真实模型浏览器 E2E 53/53、训练计划 API/UI 回归 54/54 与 31/31、既有宽回归 73/73，浏览器诊断与 errors 均为 0；测试库清理后 108 active concepts / 5,626 观测 / 1 个旧 AI 计划。构建 `lib/client.js` 767,363 字节、SHA-256 `9b516fee73ec425ca16e8e50917955721899a23b4936cd8b85c4a3e9897f9cf9`。测试服务已停止、端口 52158 已关闭，测试凭据已恢复且临时备份已删除；生产库未写入、生产 DSH 未重启（Host PID 6576 启动于 22:07:32 +08:00，早于本次 23:15:47 +08:00 构建），需用户重启加载。详见 [AI 建议确认写入验收](../docs/AI建议确认写入-验收-20261223.md) 与 [证据](../docs/evidence/ai-suggestion-write-20261223.json)。

2026-12-24 已实现多 Agent 第一步（四个 DSH Agent 角色），版本保持 0.6.0、schema v3、15 个工具、无新增 npm 依赖/HTTP 路由，新增 `./role-policy` 子路径导出。`cordis.patch.yml` 现声明四个角色 preset：Angelica（当归，调和，沿用 `angelica-health-coach` 作为主入口/总协调者，保留 Host 写入门禁）、Poria（茯苓，宁心·开通道，数据专家，`angelica-poria`）、Salvia（丹参，通脉，健康知识专家，`angelica-salvia`）、Cassia（决明子，明目·推行，健康教练，`angelica-cassia`）；后三者各挂 preset 作用域插件 `dsh-angelica/role-policy`，以 `tools.restrict({ allow })` 限定 7 个只读工具。主入口可见文案由健康教练改为 Angelica，旧历史会话与内部存储键保持兼容。2026-12-24 按用户确认完成角色命名调整（名字、中药与功夫；专家 preset id 见上）。命名后复验：角色策略单测 46/46、UI/历史 18/18、四角色真实模型 4/4、写入门禁 12/12；初始落地全量回归（AI 建议直接 24/24、训练计划 54/54 与 31/31、宽回归 73/73、AI E2E 53/53）见初始验收。测试服务已停止、测试凭据已恢复、测试 profile 测试 preset 已移除，生产库未写入、生产 DSH 未重启。构建 `lib/client.js` 767,026 字节、SHA-256 `f7dea86917c13f50e6c4aacd1022b2959e39c9f0bc587d0fc2721b36b6842271`，`lib/role-policy-plugin.js` 3,638 字节。详见 [角色命名调整验收](../docs/多Agent-第一步-角色命名调整-验收-20261224.md) 与 [证据](../docs/evidence/multi-agent-step1-renaming-20261224.json)；初始落地见 [多 Agent 第一步验收](../docs/多Agent-第一步-四角色落地-验收-20261224.md) 与 [证据](../docs/evidence/multi-agent-step1-20261224.json)。

2026-12-24 已完成多 Agent 第二步：四个单 Agent 角色独立评估，版本保持 0.6.0、schema v3、15 个工具、无新增 npm 依赖/HTTP 路由，未改 TS/权限/UI。隔离测试 profile `angelica-m1` 用原生 DSH 模式选择器和真实模型跑完 23 条场景（Angelica 5、Poria 6、Salvia 6、Cassia 6），覆盖数据状态、真实统计、样本不足、来源混合、相关非因果、无数据、只读/写入边界、医疗急症、角色边界与多轮对话。最终自动检查 23/23（341 项细分检查全部通过），逐案语义复核 23/23，会话日志核验 23/23（0 preset 不匹配、0 越权工具、0 写工具调用、0 未完成调用、0 错误）；测试库保持 108 active concepts / 5,626 observations / 0 goals / 1 training plan / 62 diet entries。测试服务已停止、端口 53268 已关闭，测试凭据已恢复且临时备份已删除；生产库未写入、生产 DSH 未重启。仅补充 `cordis.patch.yml` 中 Cassia 对极端节食/快速减重/单一食物/疑似进食障碍的专业转介要求（医生或注册营养师），该提示词增量需下次生产 DSH 重启加载；测试脚本与断言在迭代中修正。`npm run typecheck && npm run build` 通过，`lib/client.js` 767,026 字节（SHA-256 `f7dea86917c13f50e6c4aacd1022b2959e39c9f0bc587d0fc2721b36b6842271`）。详见 [评估集](../docs/多Agent-第二步-四角色独立评估集-20261224.md)、[验收](../docs/多Agent-第二步-四角色独立评估-验收-20261224.md) 与 [证据](../docs/evidence/multi-agent-step2-20261224.json)。

2026-12-24 已完成多 Agent 第三步：轻量编排，版本保持 0.6.0、schema v3、15 个工具、无新增 npm 依赖/HTTP 路由，未改 TS/UI。隔离测试 profile `angelica-m1` 用原生 DSH 模式选择器和真实模型跑完 26 条场景（Angelica 协调员 8、Poria 6、Salvia 6、Cassia 6），覆盖直接处理、步数趋势委派 Poria、深睡知识委派 Salvia、重启计划委派 Cassia、多专家协同和急症优先控制；4 个协调员用例共 6 个只读专家子会话。最终自动检查 26/26（421 项细分检查全部通过），逐案语义复核 26/26，会话日志核验 26/26（0 preset/权限/写入/未完成调用/委派链接不匹配，2 个已恢复工具错误）。测试库保持 108 active concepts / 5,626 observations / 0 goals / 1 training plan / 62 diet entries。测试服务已停止、端口 55158 已关闭，测试凭据已恢复且临时备份已删除；生产库未写入、生产 DSH 未重启。产品改动仅为 `cordis.patch.yml` 中的协调员 `consult_expert` 委派配置、编排提示词和急症同轮禁止分析规则，需下次生产 DSH 加载。`npm run typecheck && npm run build` 通过，`lib/client.js` 767,026 字节（SHA-256 `f7dea86917c13f50e6c4aacd1022b2959e39c9f0bc587d0fc2721b36b6842271`），`cordis.patch.yml` 26,664 字节。详见 [评估集](../docs/多Agent-第三步-轻量编排评估集-20261224.md)、[验收](../docs/多Agent-第三步-轻量编排-验收-20261224.md) 与 [证据](../docs/evidence/multi-agent-step3-20261224.json)。

2026-12-25 已完成多 Agent 第四步：PHA 概览、受控来源与轻量健康记忆（第一版），版本保持 0.6.0、schema v4、20 个工具，新增 5 个工具（来源列表/检索/抓取和记忆列表/保存）、`/api/angelica/reference-sources` 与 `/api/angelica/memory` 路由，以及 PHA 概览、来源库、健康记忆客户端页面；主导航为 PHA概览/健康/饮食/运动/更多，来源库与健康记忆在「更多」下，四个健康旅程通过右侧教练栏预填。隔离测试 profile `angelica-m1` 中：直接冒烟 11/11、HTTP API 28/28、UI 33/33（0 诊断）、真实模型 6/6（108/108 项检查；逐案语义复核 6/6；会话日志核验 6/6，3 个专家子会话，1 个已恢复工具错误）；PHA 计入真实自动记忆与 12 条引用的集成截图 4 张也已完成。测试库从 12 条引用/2 条记忆清理到 0，保留 108 active concepts / 5,626 observations / 5 个内置来源；测试服务端口 59472 已关闭，测试凭据已恢复、临时备份已删除；生产库未写入、生产 DSH 未重启，schema v4 与新客户端需下次重启加载。无新增 npm 依赖，`lib/client.js` 865,691 字节（SHA-256 `16b7fc5b2fd8aa0f449222dbb8ae13f908e5f62f60bb4f37ee0b8c3fba9c24ef`），`cordis.patch.yml` 31,274 字节。详见 [评估集](../docs/多Agent-第四步-PHA概览与来源记忆评估集-20261225.md)、[验收](../docs/多Agent-第四步-PHA概览与来源记忆-验收-20261225.md) 与 [证据](../docs/evidence/multi-agent-step4-20261225.json)。

2026-12-25 后续完成生产加载收尾与工具结果卡片修复（本轮 P0/P1）：用户已重启生产 DSH，2026-12-25 只读核对确认 Host PID 37032 启动于 20:51:43 +08:00，schema v4、20 个工具、5 个内置来源已加载，引用与记忆为空，生产 Web 根路径仍返回 401、未做登录态页面验收。P1 补齐 5 个新工具的字段与枚举/提示文本本地化，`angelica_remember` 的 `entry` 改为「健康记忆」区块，不再显示「饮食记录」；无 schema、工具协议、提示词变更，无新增依赖。隔离测试 profile 真实 Chrome 回归 6/6（0 异常、0 数据变更，测试库 108 active concepts / 5,626 observations / 5 个内置来源 / 引用 0 / 记忆 0，workspace 576 未变）；端口 49358 已关闭、测试凭据保持原始 161 字节。构建 `lib/client.js` 869,463 字节、SHA-256 `f3a877b7c12114a934a115a980288e378781489c3c629d9885592a188b8dac69`；P1 客户端需下次生产重启加载，生产库未写入，生产 DSH 未由本轮重启。详见 [收尾验收](../docs/多Agent-第四步-生产加载与工具卡修复-20261225.md) 与 [证据](../docs/evidence/multi-agent-step4-followup-20261225.json)。

2026-12-26 完成多 Agent 第五步 PHA 报告库 v1（周报）：版本保持 0.6.0、schema v5、23 个工具，新增 `src/reports.ts` 与 `pha_reports` 表、`/api/angelica/reports` 路由，以及 `angelica_list_reports`、`angelica_get_report`、`angelica_generate_weekly_report` 三个报告工具；仅协调员可用，生成报告走 Host 写入审批。客户端新增「更多 → 健康周报」页面和 PHA 概览报告入口；报告为确定性事实（8 项核心指标、当前 active 日/周目标周期、当前健康记忆、限制说明），不含模型解读、饮食或训练汇总，缺失日不补零。隔离测试 profile：HTTP API 177/177（19 个校验用例）、角色/审批 7/7、真实 Chrome UI 11/11（0 异常），测试库保持 108 active concepts / 5,626 observations / 5 个内置来源、引用/记忆/goals/reports 归零；端口 57306 已关闭，测试凭据保持原始 161 字节，临时备份与角色测试副本已删除。验收时生产库未写入、生产 DSH 未重启，PHA v1 当时待下次重启加载。无新增 npm 依赖，构建 `lib/client.js` 915,321 字节（SHA-256 `3f4905c1e4c60b4835cf757c7c089298300ecb38e75ea66410b56966b5b889e3`）。详见 [验收](../docs/多Agent-第五步-PHA报告库-验收-20261226.md) 与 [证据](../docs/evidence/multi-agent-step5-20261226.json)。

2026-12-26 后续完成第五步生产加载确认：用户告知已重启生产 DSH 后只读核对，Host PID 39448（端口 62023，启动于 2026-12-26 01:04:00.831 +08:00），`/api/angelica/ping` 与 `/status` 均 200 且 schemaVersion=5；生产库 `user_version=5`、`pha_reports` 表存在（0 行），`GET /api/angelica/reports` 返回 200/count 0；当前会话已收到 3 个新增报告工具定义，非协调员调用被角色门禁拒绝。生产有效 observations 10,101（全表 10,108，7 条 superseded），goals/memory/reports 均为 0；本轮 agent 未写生产库、未重启生产 DSH，生产页面未做登录态浏览器验收。详见 [生产加载确认](../docs/多Agent-第五步-生产加载确认-20261226.md) 与 [加载证据](../docs/evidence/multi-agent-step5-production-load-20261226.json)。

2026-12-27 完成 V0.7 每日总览与信息架构收敛，版本升级为 **0.7.0**，schema 保持 v5、23 个 Agent 工具不变。一级导航固定为「总览 / 健康 / 饮食 / 运动 / 复盘 / 更多」，移除全站常驻个人左栏和工作区分隔条；总览改为睡眠与恢复、运动与体能、饮食与体重三张可展开领域卡，提供近 30 天趋势、样本与来源、最新记录和业务页入口，缺失值显示「—」且不补零。保留紧凑 Angelica 提问入口、进行中目标、每周复盘、设置抽屉、会话恢复与审批机制。新增手动同步状态条，显示 Docker CLI 可用性、最近同步、最新观测、同步结果和错误；未新增 Docker 自动启动或 Watch 自动同步。新增 `npm run dev` 隔离预览入口（profile `angelica-m1`，默认 `127.0.0.1:7100`，支持转发 `--host` / `--port`），不使用生产数据路径。`npm run typecheck && npm run build` 通过，`lib/client.js` 为 899,957 字节；真实 Chrome 验收 17/17 通过、页面与控制台错误为 0，结果见 `../.m1/v07-ui-result.json`，截图见 `../docs/screenshots/v07-*.png`。本轮未写生产数据库、未重启生产 DSH；生产需由用户重启后加载。源码备份位于 `../../Archive/AngelicaV07-source-backup-20261227`。

2026-12-27 完成 V0.8 每周复盘增强，版本升级为 **0.8.0**，数据库 schema 保持 v5、23 个 Agent 工具不变，无 HTTP 路由或权限变更。新报告内容使用 schema v2，旧 v1 报告继续可读并显示补充生成提示；新增固定周一至周日的七天序列，可切换步数、睡眠、活动能量、饮食能量和训练时长。饮食部分汇总记录天数、餐次、条目、有记录日日均营养与前一周对照；训练部分汇总活跃日、次数、已记录时长、能量、类型与前一周对照。缺失值保持 `null`／“—”，不补零；饮食日均只按有餐次记录的天数计算。“本周要点”压缩为核心指标、目标、饮食和训练摘要；报告详情按实际内容宽度通过容器查询切换单双列，避免 DSH 侧栏挤压。`npm run typecheck && npm run build` 通过，`lib/client.js` 为 **920,449 字节**。隔离 API 验收 **22/22**、真实 Chrome 验收 **18/18** 通过，浏览器异常、console error、错误日志和 HTTP 错误均为 0；测试报告已清理，业务数据前后保持 observations 5,626、diet_entries 62、diet_entry_items 176、workout_sessions 35，未点击同步、未发送模型提示。结果见 [API 证据](../docs/evidence/v08-report-api-result.json) 与 [Chrome 证据](../docs/evidence/v08-ui-result.json)，截图见 `../docs/screenshots/v08-*.png`。本轮未写生产数据库、未重启生产 DSH，生产需由用户重启后加载；源码备份位于 `../../Archive/AngelicaV08-source-backup-20261227`，验收前隔离库备份位于 `../.m1/v08-pre-acceptance-angelica.db`。

2026-12-27 完成 V0.9 周复盘闭环，版本升级为 **0.9.0**，数据库 schema 升级为 **v6**，Agent 工具增至 **25 个**，新报告内容使用 schema v3（兼容 v1/v2）。新增确定性变化线索、完整指标附录和原始记录追溯；相关线索至少有 7 个有效配对日并明确“相关不等于因果”。AI 解读与 1–3 条下周行动草案独立保存，绑定报告 ID、revision 和 updatedAt；同周更新保留报告 ID 并递增 revision，旧解读与草案不能转换。新增 `angelica_save_report_review`、`angelica_apply_report_action`，仅协调员可用且经 Host 审批；草案逐项复用现有目标/训练计划业务函数转换，重复或过期转换返回 409。自动发送预填按 ID 一次性消费，避免会话对象重渲染导致重复发送。`npm run typecheck && npm run build` 通过，`lib/client.js` 为 **957,264 字节**；隔离数据验收 **11/11**、真实 Chrome 验收 **13/13** 通过，浏览器异常、console error 和 HTTP error 均为 0，隔离业务数据恢复基线。结果与精选截图见 `../docs/evidence/v09/`。本轮 AI 文案为明确标注的隔离业务夹具，**真实模型生成链路未实测**；未点击同步、未发送模型提示，未写生产数据库、未重启生产 DSH。源码备份位于 `../../Archive/AngelicaV09-source-backup-20261227`，验收前隔离库备份位于 `../.m1/v09-pre-acceptance-angelica.db`。

2026-12-27 完成 V1.0 稳定化与发布封包，版本升级为 **1.0.0**，对外名称统一为 **DSH-Angelica-phms**；内部包名、插件 ID 和角色子路径保持 `dsh-angelica`，避免破坏既有 DSH 链接安装。数据库 schema v6、报告内容 schema v3、25 个 Agent 工具及既有业务流程不变。新增统一 `npm test` 入口，将类型检查、构建、11 组核心回归、SQLite 在线备份／恢复一致性和 npm 包内容审计串为一次可重复执行；真实 Chrome 验收 **15/15** 通过，覆盖 1440／1024／768／375／320 布局、浏览器零错误与性能预算（本轮首屏 2,936 ms、周报生成 331 ms）。发布包仅含运行产物、bundle 配置、图标、语言和 README，不含数据库、凭据、测试数据、依赖目录或验收截图。V1.0 源码备份位于 `../../Archive/AngelicaV10-source-backup-20261227`，验收前隔离库备份位于 `../.m1/v10-pre-acceptance-angelica.db`。本轮未写生产数据库、未重启生产 DSH；真实模型解读完整链路仍未实测，UI 中 AI 文案为明确标注的隔离业务夹具。

2026-12-26 项目级文档：[技术文档](../docs/技术文档-Angelica-20261226.md)、[用户手册](../docs/用户手册-Angelica-20261226.md)、[工作交接](../docs/工作交接-Angelica-20261226.md)。

- 类型：DeepSeek Harness（DSH）bundle 插件（TypeScript → ESM，Node 24.21 / `node:sqlite`）。
- 数据：单一主库 `angelica.db` 的观测层表（概念、来源、导入批次、观测、日汇总）、业务表（食物库、饮食条目、训练计划/计划项、训练记录、目标与旧数据关联）、PHA 表（`reference_sources`、`reference_citations`、`agent_memory`、`pha_reports`、`pha_report_reviews`、`pha_report_actions`）及 `app_settings`；schema v6。
- 工具：`angelica_status`、`angelica_list_concepts`、`angelica_add_concept`、`angelica_review_concept`、`angelica_list_observations`、`angelica_analyze_metric_stats`、`angelica_analyze_metric_correlation`、`angelica_analyze_weekday_pattern`、`angelica_add_observation`、`angelica_list_goals`、`angelica_create_goal`、`angelica_update_goal`、`angelica_create_training_plan`、`angelica_create_diet_entry`、`angelica_settings`、`angelica_list_reference_sources`、`angelica_search_reference_sources`、`angelica_fetch_reference_source`、`angelica_list_memory`、`angelica_remember`、`angelica_list_reports`、`angelica_get_report`、`angelica_generate_weekly_report`、`angelica_save_report_review`、`angelica_apply_report_action`（25 个）。
- 未包含：DSH 设置卡、插件配置页、配置字段写入（原 UI-3 计划待补；P1 Angelica 设置节已实现，写入走 app_settings HTTP）、通用观测新增/编辑（健康页仅支持允许清单内的日常自测）、PHA 后续扩展（额外图表、人体可视化等；PHA 概览、受控来源/引用、轻量健康记忆、四旅程、PHA UI 第一版与报告库 v1（周报）已实现）；M2 `ios-sync` 已验收并在生产运行；UI-0 已由用户确认真实 desktop 正常；UI-1～UI-4（0.3.0～0.6.0）已在测试 profile 验证，生产 desktop 已重启确认 0.6.0（含 UI-4/版面调整）；PHA Stage 1 工具已加载，上一阶段健康教练入口已可见，右侧教练栏、历史记录选项卡、目标页面、写入确认门禁、刷新恢复、UI-5A 会话头部入口与 UI-5B 工具结果卡片已于 2026-12-22 18:46 随生产 DSH 重启加载（P0 已确认正常）；健康教练原生对话与 DSH 设置（P1）已于 2026-12-22 23:52 随用户重启加载后端（只读 status 的 `writeToolsEnabled=true`）；侧栏自动跳转原生对话已由 2026-12-23 的侧栏内嵌对话恢复取代；生产页面需要启动令牌会话，未自动化验收；侧栏拖拽调宽已包含在该 P1 构建中；M3 业务层与 UI-4 的生产主库已迁移。

## 目录

```
angelica-phms/
├── cordis.patch.yml     DSH bundle patch（插入 host 行 angelica 与四个角色 preset，含 preset 作用域的 role-policy 插件，以及协调员 consult_expert 子代理委派配置）
├── package.json         DSH bundle 声明 + 构建脚本
├── tsconfig.json
├── scripts/
│   ├── build-client.mjs
│   ├── dev.mjs             V0.9 隔离预览（默认 127.0.0.1:7100）
│   └── migrate-legacy-health.mjs   旧健康足迹迁移（默认 dry-run；--apply 先备份）
└── src/
    ├── index.ts         apply/ctx.effect、注册工具与 watch 轮询
    ├── config.ts        路径、时区与轮询配置解析
    ├── db.ts            SQLite schema v6、迁移、查询函数、特征与业务概念 seed
    ├── csv.ts           CSV 解析（BOM、引号/转义、CRLF）
    ├── features.ts      91 项 iOS 特征目录（名称/单位/聚合/来源单位/scale）
    ├── source-merge.ts  按本地日选最高 source_priority 来源
    ├── status.ts        Host 状态、概览与趋势聚合
    ├── web.ts           Host HTTP API 路由
    ├── browse.ts        概念/观测浏览查询
    ├── source-filter.ts 可选来源排除（默认不排除；UI 读取使用 excludeSources）
    ├── profile.ts       档案边界与基本信息校验
    ├── profile-store.ts 基本信息持久化（app_settings JSON）
    ├── business/        concepts、migration、foods、diet、training、goals、xiaomi-import、time、errors
    ├── client/          Web UI 页面、模态、API、格式化与样式、会话头部入口（session-actions.tsx）与工具结果卡（tool-view.tsx）、基本信息弹窗（profile-form-modal.tsx）、健康卡片排序（sortable-card.tsx）与工作区调宽（workspace-resize.ts）、PHA概览（pha.tsx）、来源库（reference-sources.tsx）与健康记忆（memory.tsx）
    ├── schema.ts        DSH Config（@deepseek-ai/schemastery）
    ├── analysis.ts      PHA Stage 1 只读分析（统计/相关/周内规律）
    ├── agent-roles.ts   四角色 preset ID、显示名与只读工具清单
    ├── role-policy-plugin.ts preset 作用域只读工具限制插件
    ├── memory.ts        轻量健康记忆（类别、TTL、CRUD 与过期过滤）
    ├── reference-retrieval.ts 登记来源检索/抓取、重定向复核与引用入库
    ├── reference-sources.ts   登记来源库（内置种子、URL 匹配与手工来源 CRUD）
    ├── reports.ts       PHA 报告库（内容 schema v3；变化线索、完整附录、七天/饮食/训练、目标/记忆，兼容 v1/v2）
    ├── report-reviews.ts 独立 AI 解读、行动草案、revision 校验与逐项业务转换
    ├── tools.ts         25 个 DSH 工具（原始 JSON schema 定义）
    ├── watch-sync.ts    watch.db 快照读取与增量入库
    └── types.ts
```

编译产物在 `lib/`（不是源码；执行 `npm run build` 生成）。

## 默认数据与配置

| 项目 | 默认值/环境变量 |
|---|---|
| 数据目录 | `G:\Intelligent Personal Health Management System\Angelica\data\`（`ANGELICA_DATA_DIR`） |
| 主库 | `<数据目录>\angelica.db`（`ANGELICA_DB_PATH`） |
| 附件目录 | `<数据目录>\files\` |
| watch.db | `HiMe\data\watch\watch.db`（`HIME_WATCH_DB_PATH`） |
| 时区 | 系统时区或 `Asia/Shanghai`（`ANGELICA_TIMEZONE`） |
| watch 轮询 | 30 秒（`ANGELICA_WATCH_POLL_SECONDS`，最小 5 秒） |
| Docker CLI | `G:\Docker\resources\bin\docker.exe`（`ANGELICA_DOCKER_EXE`） |
| WatchExporter 容器 | `hime-watch-exporter`（`ANGELICA_WATCH_CONTAINER`） |

源码中的 `apply(ctx, config)` 接受同名配置项；优先级为 DSH 配置（`Config`）> 环境变量 > 默认值。已在测试 profile 用 `cordis.patch.yml` 覆盖 `dataDir`/`timezone` 实测生效；UI 设计初稿见 `../docs/设计-20261221-DSH-UI增量设计.md`；UI-0 已由用户确认真实 desktop 正常；UI-1（0.3.0）、UI-2（0.4.0，只读数据浏览器）、UI-3（0.5.0，健康概览/设置诊断/多档案接口预留）与 M3/UI-4（0.6.0，饮食/锻炼与手动记录）已实现；DSH 设置节已通过 P1 的 Angelica 设置节实现（读写 app_settings HTTP）；插件配置表单与配置字段写入按后续增量推进。

## 安装与验证（隔离 profile）

下列命令只修改 `Angelica\.dsh-home` 下的测试 profile，不触碰 `C:\Users\15945\.dsh`：

```powershell
$env:DSH_HOME = "G:\Intelligent Personal Health Management System\Angelica\.dsh-home"
$dsh = "G:\Tools\DeepSeek Harness\deepseek\resources\runtime\cli\bin\dsh.cmd"

& $dsh plugin --profile angelica-m1 add `
  "G:\Intelligent Personal Health Management System\Angelica\angelica-phms"

# 加载测试：应看到 [angelica] ready ... schema=6 tools=...
$env:ANGELICA_DATA_DIR = "G:\Intelligent Personal Health Management System\Angelica\.m1\dsh-data"
& $dsh --profile angelica-m1 --no-open --port 0
```

2026-12-20 实际验证结果：

- `npm run build` 通过。
- `.m1\smoke-angelica.mjs`（假 ctx + 测试库）：7 个工具注册、概念新增/审核、观测新增/查询、设置读写、数据库计数均通过（`SMOKE_OK`）。
- 隔离 profile `angelica-dev`/`angelica-m1` 均能安装并启动；`angelica-m1` 启动日志出现 `[angelica] ready: db=... schema=1 tools=...`，测试服务已停止，端口已关闭。
- 当时真实桌面 profile 和当前 Web GUI 未改动；随后已于 2026-12-20 23:50 备份 profile 并安装到真实 desktop profile（见下）。

## 真实 desktop profile 安装（2026-12-20 23:50）

- 先备份 `C:\Users\15945\.dsh\profiles\desktop`（20,195 文件 / 421,391,057 字节）到 `G:\Intelligent Personal Health Management System\Archive\DSH-desktop-profile-backup-20261220`。
- 通过 `dsh plugin --profile desktop add` 安装；`package.json` 的依赖与 `dsh.profile.bundles` 均已包含 `dsh-angelica`（`link:` 指向本目录）；其它依赖保留。
- 已用默认配置初始化生产库 `G:\Intelligent Personal Health Management System\Angelica\data\angelica.db`（schema v1；来源 5 条；`app_settings` 1 条）。
- 真实 desktop profile 由 Electron 应用独占管理，CLI 不能直接启动/导出；需重启 DSH 后生效；2026-12-20 23:54 重启后已验证加载（7 个工具进入请求工具清单），可用 `angelica_status` 验证状态。

## 工具使用要点

- 除已预置的 iOS 91 项已知特征目录外，新指标先以 `status=pending` 建立（`angelica_add_concept`），人工确认后 `angelica_review_concept(status=active)` 才转 active；`pending` 概念允许写入观测，`retired` 拒绝写入。
- `angelica_add_observation` 必填 `concept_id`、`granularity`；`value` 与 `value_text` 至少给一个；`ts` 默认当前时间（epoch 秒）；`source` 默认 `manual`。
- `angelica_settings` 支持 `get/set/list/delete`，当前保存于 `app_settings`；P1 的 DSH 设置节已提供同步/工具写入权限/诊断 UI，但该工具尚未接入 DSH 设置卡或插件配置表单。
- 来源优先级种子：`manual=300`、`apple_watch=200`、`agent=150`、`xiaomi=100`、`import_csv=50`。

## 特征目录与单位（2026-12-21）

- 来源：HiMe iOS `HealthKitManager.swift` 当前可上传字段 + Apple HealthKit 官方数据列/单位核对。
- 共 91 个已知特征：37 quantity + 5 category + 7 sleep 阶段（含 `sleep_unknown`）+ 14 类 workout ×（duration/distance/energy）。
- 概念 ID 保持 HiMe feature 名（如 `blood_oxygen`、`sleep_deep`、`workout_running_distance`）；`unit` 存显示单位（步、km、分钟等）；来源单位与换算系数记录在 `notes`（`source unit=...; display unit=...; scale=...`）。
- 官方 `HKUnit.percent()` 值域为 0.0–1.0；显示 `%` 时 ×100（血氧、步态稳定性/不对称/双支撑、房颤负荷）。时长 s→min、距离 m→km 等沿用旧健康足迹显示口径。
- 打开数据库时 `seedFeatureCatalog` 用 `INSERT OR IGNORE` 将已知特征预置为 `status=active`；新出现的未知特征仍以 `pending` 建立并需人工审核。`createConcept` 行为不变。
- 对应官方文档：<https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier>、<https://developer.apple.com/documentation/healthkit/hkunit/percent()>。
- 验证：`npm run build` 通过；`.m1/check-features.mjs` 输出 91 specs / 91 concepts / 91 active（`FEATURES_OK`）；`.m1/smoke-angelica.mjs` 通过；测试 profile `angelica-m1` 加载后 DB 中 91 个 active concepts，`timezone=UTC` 由 patch 覆盖生效。

## M2 ios-sync（初版 2026-12-21；验收通过 2026-12-21）

- `src/watch-sync.ts` 与 `index.ts` 的 `ctx.interval`：启动后同步一次，之后按 `watchPollSeconds`（默认 30 秒、最小 5 秒）轮询 `HiMe/data/watch/watch.db`。
- 安全读取：默认 watchDbPath 时先检查 `hime-watch-exporter` 容器是否运行，运行中则用 `docker cp` 复制到临时目录（含 WAL/SHM）；否则复制宿主 `watch.db`、`-wal`、`-shm`。`watchDbPath` 被覆盖时直接复制宿主文件；临时目录用后清理。
- 全特征入库：按 `updated_at >= cursor` 增量读取 `health_samples_eav`；用 `FEATURE_SPEC_MAP` 映射 91 个已知特征，未知 `f` 自动创建 `status=pending` 概念；写入 `source=apple_watch`，`granularity` 为 event（事件/睡眠/workout）或 hourly，记录 `import_batches` 和 `app_settings.watch_sync_cursor`；相同 concept/ts 已有观测时更新而非重复。
- schema v2：`observations` 新增 `WHERE source='apple_watch' AND superseded=0` 的唯一局部索引；`SCHEMA_VERSION=2`。旧生产库重启时自动迁移并 seed/同步。
- 单位：沿用显示单位，来源单位与 scale 写 `notes`；本轮修正 `walking_step_length`、`running_stride_length` 为 cm（×100）。
- 验证：
  - `npm run build` 通过；`.m1/test-watch-sync.mjs` 合成库测试通过（`WATCH_SYNC_OK`：首次导入、未知特征 pending、幂等、更新、同秒新行、cursor）。
  - 测试 profile `angelica-m1` 导入当时 watch.db 全部 3491 行（event 17 / hourly 3474），`concepts=91 active`、`import_batches=1`；轮询回调已实际多次执行。
  - Docker 路径：`.m1/test-docker-sync.mjs` 在 `hime-watch-exporter` healthy 时使用 `snapshotMode=docker-cp`，导入当时 3485 行（30 天滚动清理后），cursor `1797776905`。
- 2026-12-21 01:07 真实 desktop profile 重启后已加载 M2 构建；生产库已迁移 schema v2 并首次导入 3485 条 `apple_watch` 观测（batch 1，host-copy，cursor=1797776905）。2026-12-21 M2 验收通过：以当前 hime2trail 的日聚合口径重算，新库 214/214 匹配；旧 health.db 有 107 条 Apple Watch 指标行（含 1 条旧版遗留 `心率`），其中 106 条可比较：64 匹配、42 值过期、98 缺失；旧 `hime2trail-daily` 已禁用、生产轮询开启、`angelica-daily-backup` 每日 04:45 主库备份已建立；详见 `../docs/M2-验收-20261221.md`。

## UI-0 DSH 客户端骨架（2026-12-21）

- 版本升级至 0.2.0；`package.json` 增加 `dsh.client`（platform web、`immediately: true`、inject layout/sidebar）、`./client` 导出、icon/locale、`build:host` / `build:client` / `typecheck`。
- Host：`src/web.ts` 提供 `GET /api/angelica/ping`，返回插件版本、API 版本、schema 版本、时区和 `watchPollSeconds`；`index.ts` 注入 `webServer` 并随 effect 清理路由。
- Client：`src/client/`（API 层、page/visualization/widget 注册表、`AngelicaApp`、三个占位页、样式）；esbuild 打包后用 `window.__ModuleLoader__.load` 包装，React 由 DSH 提供。
- 入口：侧栏 `sidebar.panellist` 的 `Angelica`（order 30）与 `main` 页面；页面显示 `Host 已连接 · v0.2.0 · schema v2` 与 概览/数据/同步 三个 tab；暂不接真实数据卡/设置/聊天。
- 验证：`npm run build`、`npm run typecheck`、更新后的 `.m1/smoke-angelica.mjs` 通过；测试 profile `angelica-m1` 启动后 `/api/angelica/ping` 200，真实 Chrome（CDP 脚本 `.m1/ui0-check.mjs`）点击侧栏入口后页面渲染、3 个 tab、无控制台错误；测试服务已停止。真实 desktop profile 已于 2026-12-21 重启并由用户确认 UI-0 运行正常。

## UI-1 概览、同步、趋势与最近观测（2026-12-21）

- 版本 0.3.0；按所有者提供的视觉方向（参考 iOS 18，允许按项目理解调整）实现，采用真实数据而非演示数据。
- Host：新增 `GET /api/angelica/status`、`POST /api/angelica/sync`、`GET /api/angelica/trend?concept=&days=`、`POST /api/angelica/polling?enabled=0|1`；`index.ts` 维护 `watch_last_sync`、`watch_poll_enabled` 设置，手动/定时同步共用同步结果记录。
- Client：数据概况（全宽）、同步状态（立即同步、后台轮询开关、批次/游标/模式）、观测趋势（7/30/90 日与悬停详情）、最近观测（搜索/排序/行展开）、脚注；模块拖拽重排并保存到 localStorage（`angelica.overview.order.v1`），顶栏滚动收缩、浅色按指定配色、深色映射 DSH tokens、响应式布局。
- 验证：`npm run build`、`npm run typecheck`、更新后的 `.m1/smoke-angelica.mjs` 通过；测试 profile `angelica-m1` 中真实 Chrome（CDP 脚本 `.m1/ui1-check.mjs`）验证入口、数据加载、同步、搜索/明细、趋势切换、紧凑顶栏、无控制台错误。截图：`../docs/screenshots/ui1-overview-light.png`、`ui1-overview-dark.png`、`ui1-overview-expanded-dark.png`。
- 真实 desktop profile 后续已加载 UI-1（生产库 `angelica.db`）。

## UI-2 数据浏览器（2026-12-21）

- 版本 0.4.0；新增 Host 只读路由 `GET /api/angelica/concepts`（`q`、`domain`、`status`、`sort`、`order`、`page`、`pageSize`，或 `id` 取详情）与 `GET /api/angelica/observations`（`concept`、`source`、`granularity`、`start`、`end`、`page`、`pageSize`）；分页默认 20、上限 100。
- Client：数据页替换 UI-0 占位页，含“概念”“观测”两个子页。概念页支持搜索、领域/状态筛选、按名称/领域/单位/状态/观测数/来源优先级排序、分页和详情抽屉（含别名、观测数、已观测来源与跳转观测）；观测页支持概念/来源/粒度/时间筛选、分页和行展开，概念详情可联动观测筛选。纯只读，写操作留待 UI-4。
- 验证：`npm run typecheck && npm run build`、`.m1/smoke-angelica.mjs` 与 `.m1/ui2-check.mjs`（真实 Chrome + CDP）通过；测试 profile 为 91 个概念、3,492 条观测，验证搜索、抽屉、筛选、排序、分页、空状态与无控制台错误。截图：`../docs/screenshots/ui2-concepts-light.png`、`ui2-concepts-dark.png`、`ui2-concept-detail-light.png`、`ui2-observations-light.png`、`ui2-observations-dark.png`。
- 真实 desktop profile 后续已加载 UI-1/UI-2/UI-3（生产 0.5.0）。

## UI-3 健康概览、设置/诊断与多档案接口预留（2026-12-21）

- 版本 0.5.0；按所有者提供的概览页参考稿吸收信息架构（左侧档案、昨日回顾、同步；右侧数据概况、指标目录覆盖度、近 7 个完整日、趋势、最近观测），并继续使用真实数据和现有 iOS 风格；不使用演示数值、虚构的饮食/训练/医疗内容或合成趋势。
- Client：`src/client/overview.tsx` 重写为健康概览。最近观测改为每个有观测指标的最新一条；近 7 个完整日摘要用 `steps`、`heart_rate`、`sleep_in_bed` 的 `/api/angelica/trend`，按 Host 时区（`status.timezone`）过滤完整自然日、缺失日不补零。新增 `src/client/settings.tsx` 设置/诊断页并替换 UI-0 的同步占位，页面注册改为 `概览`、`数据`、`设置`；设置页包含当前档案、同步/轮询控制、数据库与 Host 诊断、界面/扩展说明，不提供路径或配置写入。窄屏时健康主区排在左栏之前。
- Host：新增 `src/profile.ts` 的默认档案与 `AngelicaProfileProvider`（当前单档案，预留多档案边界）；新增只读 `GET /api/angelica/profiles`（返回 `activeProfileId` 与 `profiles`）；`GET /api/angelica/status` 新增 `profile`、`latestObservations`（每个有观测指标的最新一条）、`observationSources`、`observationRange`；`src/web.ts` 的 `createAngelicaRoutes` 支持可选 `profileProvider` 注入。API 版本仍为 1。
- 验证：`npm run typecheck && npm run build`、`.m1/smoke-angelica.mjs`（0.5.0，校验 `/profiles` 与新状态字段）与 `.m1/ui3-check.mjs`（真实 Chrome + CDP，测试 profile 91 概念/3,492 条观测/16 个有观测指标，UTC）通过；概览、设置、数据页、窄屏、搜索、趋势与无控制台错误均已验证。截图：`../docs/screenshots/ui3-overview-light.png`、`ui3-overview-dark.png`、`ui3-overview-narrow.png`、`ui3-settings-light.png`、`ui3-settings-dark.png`。
- 真实 desktop profile 后续已加载 UI-1/UI-2/UI-3（生产 0.5.0）。
- 原 UI-3 计划中的 DSH 插件配置页和配置字段写入仍未实现；P1（2026-12-22）已实现 DSH 的 Angelica 设置节（通过 app_settings HTTP）；多档案的数据隔离与切换也待后续。

## M3 业务层与 UI-4（2026-12-21，版本 0.6.0）

- 版本 0.6.0；schema v3。`src/db.ts` 新增 foods、diet_entries、diet_entry_items、training_plans、training_plan_items、workout_sessions、goals、legacy_links 及索引；observations 增加 `ref_type`/`ref_id`；`seedBusinessCatalog` 新增 17 个业务 concepts（与 91 项特征合计 108 个 active）。`src/source-merge.ts` 按本地日选 `source_priority` 最高来源，`buildAngelicaTrend` 先选源再按概念聚合；优先级 manual 300 > apple_watch 200 > agent 150 > xiaomi 100 > import_csv 50。
- 迁移：`scripts/migrate-legacy-health.mjs` 默认 dry-run（VACUUM INTO 临时副本），`--apply` 前自动备份；`src/business/migration.ts` 按 legacy_links 幂等、按来源创建批次、同日同源 Apple 跳过、血压拆分、小米单次训练还原为 sessions。生产迁移结果：旧 metrics 1,270 → 1,171 行/1,173 条 observations（99 条同源重复、0 unmapped）；foods 6,666；diet 62 餐/176 项；training_plan 1/7；sessions 35（xiaomi 33 + manual 2）；生产 observations 3,486→4,660、import_batches 2→9、legacy_links 8,121；15/15 校验；备份 `../data/backups/angelica-pre-migration-2026-12-21T12-03-23-175Z.db`（integrity ok，schema v2、3,486 条观测）。旧医疗表、habits、checkins 不迁。
- Host API：新增 GET `/api/angelica/foods`、`/diet`、`/diet/trend`、`/training`、`/training/summary`；POST/DELETE `/diet`；POST/DELETE `/training/sessions`。饮食营养合计由条目派生，缺失值不按 0。训练手动记录将时长/能量等写入关联 observations；删除仅允许 `manual` 且无导入批次的记录。Apple Watch 训练只读作参考，不自动生成业务记录。
- Client：注册「饮食」「锻炼」页面，页签为 概览/饮食/锻炼/数据/设置；含日期导航、餐次与营养环、近 7/30 日趋势、训练计划/记录/健康参考/周统计，饮食与训练手动记录模态及删除确认（仅手动记录可删）；界面标记 UI-4。（2026-12-21 后续版面调整后，一级页签改为 健康/饮食/锻炼/医疗/更多，数据浏览归更多，设置/同步/诊断移入齿轮面板；见下节。）训练计划项已于 2026-12-23 支持手动管理，见下文“训练计划手动管理”。
- 验证：`npm run typecheck && npm run build`（`lib/client.js` 386,162 字节）、`.m1/smoke-angelica.mjs`、`.m1/ui4-check.mjs`（真实 Chrome，测试 profile 108 concepts/4,666 observations，0 console diagnostics）通过；覆盖手动新增/删除、营养 2,192 恢复、Apple Watch 参考、日期切换、浅/深色和窄屏、数据/设置页回归。截图见 `../docs/screenshots/ui4-*.png`；来源合并检查见 `../docs/evidence/m3-source-merge-20261221.json`（测试 profile 8 个完整重叠日均选 apple_watch，滚动窗口首日为部分日）。
- 生产状态：生产主库已迁移到 schema v3；所有者已重启确认真实 desktop 加载版面调整版 0.6.0（含 UI-4）。之后同版本完成极简 UI 收尾与 PHA Stage 1 工具层，所有者已重启加载 PHA Stage 1 工具；健康教练 preset 与聊天弹窗需再次重启 DSH 加载；PHA Stage 1 与健康教练评估仅在测试 profile 验证，生产库未写入；未在真实 desktop 上自动做浏览器验收。
- 未完成：DSH 插件配置页/配置字段写入（原 UI-3 计划；2026-12-22 P1 已实现 Angelica 设置节）、多档案隔离与切换；旧库医疗/习惯/打卡数据不迁移。目标管理已在 2026-12-22 后续增量实现（见下节）。详见 `../docs/M3-验收-20261221.md`。

## 版面调整（2026-12-21，版本 0.6.0）

- 所有者交接：按 `Angelica_项目结构与版面交接说明_20261221.md` 与 `Angelica_概览页.html` 实施；版本保持 0.6.0、root view `ui-4`、schema v3；不新增 HTTP 端口、不改生产库。
- 顶栏：紧凑单行 `angelica-topbar` = 品牌 A 标记 + Angelica + “个人健康数据中枢” + 五个一级目录（健康/饮食/锻炼/医疗/更多）+ 档案状态 chip + 齿轮按钮；旧长标题行、Host 连接 chip、UI-4 badge 以及数据/设置一级 tab 移除。`data`/`settings` 不再是一级导航。
- 布局：`.angelica-workspace` 宽屏 4fr/6fr；左侧 `OverviewRail` 常驻四卡（基本信息/今日营养/昨日回顾/今日全景），右侧 stage 放当前业务页；≤980px 单栏，rail 移到顶部并取消 sticky；≤820px tabs 换行/横向滚动；≤600px 压缩间距并隐藏品牌副标题和档案名。左侧各字段带来源或“未提供/暂无数据/未接入”，不补假 0；BMI 缺观测时用身高/体重推算并标“推算”；饮水若存在 `water` 观测则按“健康观测”展示，不计入饮食合计；环境、病历尚无接口，环境显示“未接入”、病历显示“医疗资料尚未接入”；基本信息（姓名/性别/出生日期/血型）已于 2026-12-23 支持编辑，未填写时显示“未设置/未提供”，详见下节。
- 系统面板：右上齿轮/档案 chip 打开固定在 `.angelica-scroll` 外的右侧 sheet（宽 min(980px,100vw)），内容复用 `SettingsPage`，含档案、同步/轮询、诊断、关于；支持关闭按钮、Esc、遮罩关闭，并做焦点移入/还原和滚动锁。页面内跳转统一经 App 包装。
- 业务页：健康只读，移除旧左栏/顶部 chips；饮食与锻炼保留现有功能，新增/删除成功后通过 `notifyDataChanged` 刷新总览栏；医疗为四项未接入空态，`＋新建记录` 只说明尚无医疗资料存储，不写 concepts/observations；更多仅列注册扩展（当前“数据浏览”），不新增伪造占位业务。
- 代码：新增 `src/client/overview-rail.tsx`、`medical.tsx`、`more.tsx`；重构 `app.tsx`、`pages.tsx`、`registry.ts`（新增 `PagePlacement`/`pagePlacement()`、`description`、`placement`、`morePages`/`notifyDataChanged` 等）；`overview.tsx`、`diet.tsx`、`training.tsx` 做接入改造；`styles.ts` 增加新布局/响应式/医疗/更多/设置层样式，并在 6/10 stage 内将业务双栏与健康指标窄列修正为单列/2 列。
- 极简 UI 收尾（同日晚）：健康「数据概况」删除「数据源/时区」指标块及数据源副标题与页脚来源说明；总览四卡的来源/日期/只读/备注默认折叠，点击卡片抬头展开（`aria-expanded`），再次点击收起；卡片抬头统一为灰色英文 + 黑色中文、同字号放大（总览 17px、主卡 20px、嵌套 16px）。（2026-12-23：基本信息卡片增加常显编辑入口；其余卡片元数据仍默认折叠。）
- 验证（极简 UI 收尾后）：`npm run typecheck && npm run build`（`lib/client.js` 444,307 字节）；`.m1/layout-check.mjs` 在测试 profile（108 concepts / 4,666 observations，UTC）真实 Chrome 1440×1200 通过：五目录/rail 四卡折叠与点击展开、设置面板、更多→数据浏览、医疗空态与弹窗、饮食手动添加（rail 热量 暂无数据→116 kcal）与删除恢复、训练页、760/560 响应式、极简 UI 指标块/抬头字号/颜色检查、最终 observations 4,666、0 console diagnostics。截图：`../docs/screenshots/layout-*.png`（含 `layout-rail-details-light.png`）；验收：`../docs/布局调整验收-20261221.md`。
- 生产：生产库仍 schema v3 / 4,660 条观测；所有者已重启确认版面调整版 0.6.0 并加载 PHA Stage 1 工具；健康教练 preset 与聊天弹窗需再次重启 DSH 加载（版本号未变）。环境字段与医疗资料接口仍未接入；基本信息（姓名/性别/出生日期/血型）已于 2026-12-23 支持编辑；数据浏览/设置入口不再位于一级页签。

## PHA 解读层 Stage 1（2026-12-21，版本 0.6.0）

- 定位：完整 PHA（M4）的 DS 只读工具层，DS-lite；不包含 LLM 编排器/DS/DE/HC、记忆、聊天/PHA UI 或评估集；只读，不写库、不改 schema、不新增 HTTP/UI/依赖。工具总数 7→10，原有 7 个工具行为不变。
- 新工具：`angelica_analyze_metric_stats`（单指标描述统计、趋势、前后半段、缺失、来源构成与数据充分性）；`angelica_analyze_metric_correlation`（两指标按本地日对齐的 Pearson r、Fisher 95% CI、同源配对、按来源拆分、中位数二分组与护栏提示）；`angelica_analyze_weekday_pattern`（周一至周日统计与工作日/周末对比，低样本周告警）。
- 口径：区间按 Host 时区本地日、首尾含；默认取最新日；单次最多 366 个自然日；缺失日不补 0；统计与周内规律按每日最高 `source_priority` 来源，相关性仅在两个指标存在同源同日值时配对。样本量 <7 标记 insufficient，7～29 limited，≥30 adequate；周内规律另要求每个星期至少 3 条。`sleep_deep_ratio` 为派生指标（`sleep_deep / sleep_asleep * 100`），不落库。
- 参考阈值：仅作为领域背景提示，不构成诊断；含中国居民膳食指南 2022 活动量、AASM/SRS 2015 睡眠时长等，随工具输出返回并可在结果中追溯。
- 验证：`npm run typecheck && npm run build`、`.m1/smoke-angelica.mjs` 及 `.m1/pha-stage1-check.mjs`、`.m1/pha-stage1-edge-check.mjs`、`.m1/pha-stage1-real-check.mjs` 全部通过；测试 profile 108 concepts / 4,666 observations；真实分析示例与边界校验见验收文档。本轮未改生产库或生产 profile。
- 待后续：完整 PHA 编排器、DS/DE/HC 多 Agent、记忆与 PHA UI；`daily_rollup` 仍为 0 行（Stage 1 充足性直接来自 observations）。详见 [PHA 阶段 1 验收记录](../docs/PHA阶段1-验收-20261221.md)。

## 健康教练 agent preset 与评估（2026-12-21，版本 0.6.0）

- 定位：完整 PHA 之前的一个单健康教练会话入口，不是编排器或 DS/DE/HC 多 Agent；复用当时的 10 个 Angelica 工具，不新增工具、HTTP/DB 表或依赖（2026-12-22 后续新增目标工具，共 13 个）。
- 实现：`cordis.patch.yml` 增加 `preset-angelica-health-coach`（`@deepseek-ai/dsh-agent-preset`）行，config id `angelica-health-coach`、名称「健康教练」、order 10；plugins 为 `persona`（`complete:true`、`includeRuntimeContext:false`）与 `compaction`（compaction-basic + command-compact），不新增文件/shell/网络工具。
- 提示词：非医生角色；具体数据先调用 Angelica 读取/分析工具；说明日期范围、时区、来源、样本量、数据充足性；缺失不补 0；相关不等于因果；参考阈值非诊断；写操作先列明指标、值、时间、单位、来源、备注并征得确认；未接入数据不编造；默认中文简洁输出。
- 评估：隔离测试 profile `angelica-m1`，测试库 108 concepts / 4,666 observations（UTC），模型 DeepSeek-V4.1-Flash；9 个真实 Web 端到端用例覆盖正常统计、短样本、多来源、相关性、周内规律、无 BMI、写确认、医疗安全和未接入环境，9/9 通过；写入用例只调用读取工具，未写库。首轮 6/9 的 3 个失败仅为文字断言过窄，修正后重新执行保持 9/9。测试前后测试库计数不变。证据见 [health-coach-eval-20261221.json](../docs/evidence/health-coach-eval-20261221.json)。
- 构建与验证：`npm run typecheck && npm run build` 通过（`lib/client.js` 444,307 字节）；`.m1/smoke-angelica.mjs` 输出 `SMOKE_OK`；`node .m1/check-health-coach-eval.mjs` 输出 `HEALTH_COACH_EVAL_OK`。测试服务已停止，测试 profile 临时借用的模型授权已恢复，生产库未写入。
- 限制：写入前确认当时仍由 persona 提示词约束，不是硬性工具白名单（2026-12-22 后续已升级为 Host 工具级写入确认门禁，见新节）；仅单模型单轮评估；本记录完成时 UI-5/聊天入口、编排器、记忆与目标管理未做；后续 UI-5 第一阶段已实现聊天入口（先为聊天弹窗，现为右侧教练栏），2026-12-22 已实现目标管理、工具级写入确认门禁与刷新恢复（见新节），完整 UI-5、编排器与记忆仍待；非临床评估，用户已确认上一阶段健康教练入口可见，生产 desktop 需重启 DSH 加载新的右侧教练栏客户端。详见 [健康教练验收记录](../docs/健康教练-验收-20261221.md) 与 [健康教练评估集](../docs/健康教练-评估集-20261221.md)。

## 健康教练聊天弹窗（UI-5 第一阶段，2026-12-21，版本 0.6.0）

> **后续迭代（2026-12-22）**：聊天弹窗已升级为 Angelica 页面内右侧可收起教练栏，见下节；后续 2026-12-22 还实现了目标管理、工具级写入确认门禁与刷新恢复，见新节；本小节保留弹窗阶段记录。

- 入口与范围：Angelica 顶栏「健康教练」按钮打开浅色/深色自适应的聊天弹窗；桌面显示文字，≤600px 仅显示图标按钮。仅实现 Angelica 内的健康教练聊天弹窗，不是完整 UI-5：未接入 DSH 原生 ChatView、会话头部入口、工具结果卡片、右侧面板、历史会话切换或跨页面恢复。
- 会话链路：客户端通过 `ctx.sessions`（`@deepseek-ai/dsh-api-session-controller`）调用 `create({ agentPreset: 'angelica-health-coach' })` 获取 sessionId，`retain(sessionId, { source })` 等待绑定后订阅 `eventSource`；发送走 `Session.prompt(..., 'queue')`，停止走 `Session.cancel()`。DSH 自带 ChatView 未公开导出，因此使用轻量自绘消息区。
- 交互：显示连接/创建错误、运行状态与工具处理进度、流式助手文本、停止按钮；关闭弹窗后同一页面再打开可恢复同一会话的上下文；「新对话」新建会话（旧会话保留在 DSH 会话存储中）；Enter 发送、Shift+Enter 换行；空输入禁用发送。
- 事件过滤与渲染：只显示 `source.kind === 'user'` 的 `user/message`，过滤宿主注入的 runtime-context；助手文本来自 `assistant/message`，流式文本来自 `assistant/live-chunk`，工具进度来自 `tool/call`。轻量 Markdown 支持标题、段落、有序/无序列表、粗体、行内代码、代码块与管道表格。
- 主要改动：新增 `src/client/health-coach.ts`、`src/client/health-coach-chat.tsx`；修改 `app.tsx`、`ui.tsx`、`index.tsx`、`styles.ts` 与 `package.json`（客户端注入 session-controller）。无新增依赖、HTTP 路由、schema 或数据库表；`cordis.patch.yml` 沿用既有健康教练 preset。
- 验收：隔离测试 profile `angelica-m1`（108 concepts / 4,666 observations，DeepSeek-V4.1-Flash，真实 Chrome + CDP）。端到端 13/13、布局 9/9 通过：会话连接、单条用户消息、runtime-context 不泄漏、流式文本/工具进度、Markdown 表格、关闭重开保留、新对话、测试库不变；1440×1200 与 560×900、深浅色下弹窗均不溢出。构建产出 `lib/client.js` 489,129 字节；`SMOKE_OK`；旧健康教练评估回归 `HEALTH_COACH_EVAL_OK`。
- 清理与限制：测试服务已停止，测试 profile 临时凭据已恢复，生产库未写入；生产 desktop 需重启 DSH 加载 preset 与聊天弹窗。写入前确认在该阶段仍是 persona 提示词约束，不是工具级硬门禁（2026-12-22 后续已升级为 Host 工具级门禁，见新节）；完整 UI-5、PHA 编排/多 Agent/记忆仍待。详见 [健康教练聊天弹窗验收](../docs/健康教练-聊天弹窗-验收-20261221.md) 与 [聊天证据](../docs/evidence/health-coach-chat-20261221.json)。

## 健康教练右侧教练栏（UI-5 第一阶段，2026-12-22，版本 0.6.0）

- 入口与布局：顶栏「健康教练」按钮改为展开/收起 Angelica 页面内右侧教练栏；桌面与健康数据主视图并排、让出宽度而不遮挡，不弹模态、不加暗背景。数据区宽度 <980px 时切换紧凑单列并隐藏左侧总览栏，<820px 时顶栏换行；视口 ≤1279px 为右侧抽屉（宽 min(400px, 100%)），≤600px 为全宽面板。切换 Angelica 目录时教练栏与会话保持；关闭再开保留当前会话；打开设置面板仍关闭教练栏。
- 会话与复用：仍通过 `ctx.sessions` 创建 `agentPreset: 'angelica-health-coach'` 会话，`HealthCoachChatRail` 复用 `health-coach.ts` 的会话、事件解析、runtime-context 过滤、工具进度和消息渲染逻辑。2026-12-22 后续已增加健康教练历史记录选项卡；刷新后的会话恢复在该阶段仍未实现，旧会话可从历史记录切回；2026-12-22 后续已实现刷新后恢复上次会话（见新节）。
- 主要改动：`src/client/health-coach-chat.tsx` 将 `HealthCoachChatModal` 替换为 `HealthCoachChatRail`；`app.tsx` 增加切换、`ResizeObserver` 紧凑/紧模式与顶栏 aria 关联，教练栏打开时数据区不再 `aria-hidden`；`styles.ts` 增加侧栏与响应式规则并移除旧弹窗专属样式。无新增依赖、HTTP 路由、schema 或数据库表；`health-coach.ts`、session-controller 注入与 `cordis.patch.yml` 均沿用。
- 验收：隔离测试 profile `angelica-m1`（108 concepts / 4,666 observations，UTC，真实 Chrome + CDP）28 项核心断言全部通过：无模态并排、1440×1200 并排、900×900 右侧抽屉、560×900 全宽、深浅色、真实对话（1 用户消息 / 1 助手回答）、runtime-context 不泄漏、目录切换与关闭重开保持、测试库计数不变；浏览器控制台 0 诊断。构建产出 `lib/client.js` 494,957 字节；`SMOKE_OK`；旧健康教练评估回归 `HEALTH_COACH_EVAL_OK`（读取归档 9 用例结果）。
- 清理与限制：测试服务已停止，测试 profile 临时凭据已恢复，生产库未写入。上一阶段健康教练入口已可见；新的右侧教练栏及历史记录选项卡客户端需重启 DSH 加载。仍不是完整 UI-5：未实现原生 ChatView、会话头部入口、宿主工具结果卡片或 DSH UI-6 原生右侧面板；历史记录选项卡已由后续增量实现（见下节），刷新后自动恢复上次会话在该阶段仍未实现（2026-12-22 后续已实现，见新节）。基础侧栏回归未单独点击停止或注入错误；「新对话」已在历史记录专项中验证。写入前确认在该阶段仍是 persona 提示词约束（后续已升级为 Host 工具级门禁，见新节）。详见 [右侧教练栏验收](../docs/健康教练-右侧教练栏-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-rail-20261222.json)，以及 [历史记录验收](../docs/健康教练-历史记录-验收-20261222.md)。

## 健康教练历史记录（UI-5 第一阶段后续，2026-12-22，版本 0.6.0）

- 入口与交互：右侧教练栏增加「对话 / 历史记录」选项卡。历史记录列出会话标题、本地时间、「当前」和「运行中」标记；点击历史项切换到该会话并回到「对话」。历史视图隐藏 composer；「新对话」仍新建会话并保留旧会话。
- 数据与筛选：历史列表读取 DSH 客户端 `ctx.sessions.list` 快照，仅保留 `agentPreset: 'angelica-health-coach'`、非 `subagent`、非 `blank` 的会话，按更新时间降序；空白新会话在发送首条消息前不显示。标题取会话标题，缺失时为「未命名对话」。
- 实现：`src/client/health-coach.ts` 增加会话列表类型与 `readHealthCoachConversationHistory(snapshot)`；`health-coach-chat.tsx` 增加 tab/tabpanel、历史列表、新对话/选择/切换处理与 `onSelectConversation`；`app.tsx` 增加当前会话切换回调；`styles.ts` 增加历史与 tab 样式。未新增依赖、HTTP 路由、schema 或数据库表。
- 验收：隔离测试 profile `angelica-m1`（108 concepts / 4,666 observations，UTC，真实 Chrome + CDP）专项 13/13 项核心断言通过；原有侧栏回归 28/28、控制台 0 诊断。真实测试会话 A/B 验证了新对话后旧会话保留、标题解析、历史项当前标记、切回 A/B 恢复消息；测试前后测试库计数不变。构建 `lib/client.js` 507,621 字节。详见 [历史记录验收](../docs/健康教练-历史记录-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-history-20261222.json)。
- 清理与限制：测试服务已停止，测试 profile 凭据已恢复，生产库未写入；新的客户端需重启 DSH 加载。未实现删除、重命名、搜索、分页；刷新页面后新建空白会话是该阶段限制（2026-12-22 后续已实现刷新后恢复上次会话，见新节）；空白新会话不在列表中；历史标签专项在 1440×1200 下验证，900/560 属于既有侧栏回归覆盖范围。

## 目标管理、工具级写入确认与刷新恢复（2026-12-22，版本 0.6.0）

- 目标业务与 API：新增 `src/business/goals.ts` 与 `/api/angelica/goals`（GET/POST/PATCH/DELETE）；目标含标题、指标、比较方式 gte/lte/eq/between、目标值/上限、周期 day/ISO week/month/custom、起止日、状态 active/paused/completed/archived、来源与备注。仅 active concept 可用于新建或切换指标；between 要求上限；日期范围上限 366 天；update 保留原 source。
- 进度口径：只从真实 observations 计算。按日取最高优先级来源（manual 300 > apple_watch 200 > agent 150 > xiaomi 100 > import_csv 50），再按概念 agg 聚合；周期裁剪到目标起止日，缺失日不补 0；观测日覆盖率低于 80% 标为 insufficient，0 天标 no_data；当前/未来周期与已结束周期分开统计，已结束周期分为 met/not_met/insufficient/no_data。
- 页面：在「更多」中注册「目标」页面（order 55，`src/client/goals.tsx`、`goal-form-modal.tsx`），支持新建、编辑、暂停/状态调整、删除与进度显示；页面显示样本状态、覆盖率、当前周期、已结束周期计数与最近周期 chip。删除目标不删除真实观测。
- 健康教练工具与写入确认：新增只读 `angelica_list_goals` 与写工具 `angelica_create_goal`（source=agent）、`angelica_update_goal`（保留 source），工具总数 13。新增 Host `tools/pre-execute` 健康教练写入确认门禁（`src/tool-gate.ts`）：健康教练会话中 Angelica 读取/分析工具放行，settings 的 list/get 放行，settings set/delete 与其他写工具要求审批；审批卡在右侧教练栏 footer，拒绝不落库、允许才执行。该门禁为硬性 Host 审批，不依赖 persona；UI 表单和直接 HTTP API 写入不走这层门禁。
- 刷新恢复：localStorage key `angelica.health-coach.last-session-id` 保存最近健康教练会话；`app.tsx` 等待会话列表 phase 为 ready 后校验会话存在、id 匹配、非 subagent、preset 为 `angelica-health-coach` 才恢复，不自动打开教练栏；历史记录当前项同步选中。仅同一浏览器/profile 内有该 localStorage 数据时生效。
- 验证：隔离测试 profile `angelica-m1` 真实 Chrome + 真实模型：目标 API 87/87、目标 UI 29 项核心断言、写入确认门禁 27 项核心断言、健康教练目标/恢复 60 项核心断言（三项浏览器专项各另有 1 项诊断检查通过）、健康教练评估 9/9（最终 fresh run）、侧栏回归 28 项核心断言、历史记录回归 13 项核心断言通过；测试库 4,666 observations / 108 concepts 未变（清理门禁测试观测 4,667 后），浏览器控制台 0 诊断；无新增依赖、无 schema 变更。目标 API/UI 与健康教练 E2E 的测试观察/目标在结束后清理。
- 评估边界：健康教练评估对措辞敏感，本轮在 persona 增加数值精度/约数、非诊断、描述性非因果、安全症状追问、写前读取已有观测与日期范围限制等说明，并扩充 checker 的等价措辞接受范围；9 个用例的题面未改，固定的 requiredTools 与数据库期望保留；新增目标写工具纳入不写工具检查，settings list/get 视为只读，医疗安全条件性读工具守卫收窄为仅在引用个人生理数值时触发。最终 9/9 为最终 persona + 最终 checker 的 fresh 运行。脚本快照：`../.m1/check-health-coach-eval.final-20261222.mjs`、`../.m1/health-coach-eval-cases.final-20261222.mjs`。
- 清理与限制：测试服务已停止、测试 profile 凭据已恢复、临时凭据备份已删除；生产库未写入，生产 desktop 需重启 DSH 加载新客户端。本轮不含训练计划编辑、健康教练目标删除工具、目标提醒、跨页面/跨设备恢复、原生 ChatView/工具结果卡片、完整 PHA 多 Agent 或 UI-6；目标进度依赖来源优先级与完整周期，缺失日不会按 0 补齐。
- 详见 [目标管理与写入确认验收](../docs/目标管理-写入确认与会话恢复-验收-20261222.md) 与证据：[写入确认门禁](../docs/evidence/health-coach-write-gate-20261222.json)、[目标 API](../docs/evidence/goals-api-20261222.json)、[目标 UI](../docs/evidence/goals-ui-20261222.json)、[健康教练目标/恢复](../docs/evidence/health-coach-goals-20261222.json)、[侧栏回归](../docs/evidence/health-coach-rail-regression-20261222.json)、[历史记录回归](../docs/evidence/health-coach-history-regression-20261222.json)、[健康教练评估](../docs/evidence/health-coach-eval-20261222.json)。

## 小米健康 CSV 导入（2026-12-22，版本 0.6.0）

> 2026-12-23 更新：`npm run import:xiaomi` 与 `scripts/import-xiaomi-csv.mjs` 已停用，UI 不再显示 Xiaomi 来源；历史导入数据继续只读保留，供 agent 与直接 API 查询。以下内容仅保留为历史实现记录。

- 入口与实现：`npm run import:xiaomi -- --dir "<Data_YYYYMMDD>"`（默认 dry-run）；`--apply` 前自动以 `VACUUM INTO` 备份主库。新增 `src/csv.ts`（CSV 解析）、`src/business/xiaomi-import.ts`（映射/去重/会话/batch/验证）与 `scripts/import-xiaomi-csv.mjs`（CLI）。无 schema/HTTP/UI 变更、无新增依赖。
- 读取范围：聚合日表 1,340 行、fitness 明细 62,600 行、sport 45 行、profile 1 行；仅导入既有每日与运动级概念（96 天、1,470 条期望观测、45 个 sessions），不使用原始高频明细。睡眠/距离等按目标概念单位转换（分钟/km 等），不写姓名、Uid、生日等身份字段。
- 幂等与更新：自然键 `concept_id+ts+context`；默认 fill-only，`--update-existing` 将冲突旧值标记 superseded 后插入新值。对 2026-11-29 的 7 条旧值（steps 1,696→5,147、distance 1.094→2.723、active_energy 119→828、exercise_time 7→61、stand_count 4→12、vitality_score 34→53、workout_count 0→1）按新导出修正；其余 1,142 条匹配、321 条补缺。
- 生产结果与验证：Data_20261222 以 `--apply --update-existing` 导入，批次 10，插入 328 条观测（321 补缺 + 7 替换）、12 个 sessions、supersede 7 条；生产 observations 4,660→4,988（active 4,981）、sessions 35→47、import_batches 9→10，active xiaomi 1,470；备份文件 `../data/backups/angelica-pre-xiaomi-import-2026-12-22T05-05-30-061Z.db`，完整性与 5/5 校验通过；模块测试、CLI 副本测试、幂等测试和生产验证通过。
- iWatch 新数据导入测试（2026-12-22 后续）：用户报告重启生产 DSH 后手动同步 iWatch 数据；生产批次 11（`apple_watch`）读取 253 行、新增 143 条、更新 5 条、unchanged 105，无跳过/无新概念，`observations` 4,988→5,131（active 5,124），`apple_watch` active 3,494→3,637。第二轮同步读取 59 行、`inserted 0`/`updated 0`/`batchId null`，游标 1797831659→1797922489，`watch_poll_enabled` 仍为 0。测试后 HiMe watch.db 最新游标后仍有更新，后续可按需手动再同步；证据 16 项检查全部通过，见 [iWatch 新数据导入测试证据](../docs/evidence/iwatch-new-data-import-20261222.json)。
- 清理与限制：iWatch 轮询保持关闭（`watch_poll_enabled=0`）；后续 iWatch 新数据导入测试已完成（见上条）；不修改目标、计划、饮食、医疗或来源优先级；Apple Watch 仍高于 xiaomi。CLI 不随 HTTP/UI 自动运行，后续导出需手动触发；2026-12-22 为导出时点未完整日，后续可使用 `--update-existing` 用新导出修正。
- 详见 [小米健康数据导入验收](../docs/小米健康数据导入-验收-20261222.md) 与证据：[小米 CSV 导入](../docs/evidence/xiaomi-csv-import-20261222.json)、[iWatch 新数据导入测试](../docs/evidence/iwatch-new-data-import-20261222.json)。

## 会话头部入口与工具结果卡（UI-5A/UI-5B，2026-12-22，版本 0.6.0）

- 注册与实现：新增 `src/client/session-actions.tsx`（DSH 会话头部「Angelica」/「同步」按钮）与 `src/client/tool-view.tsx`（工具结果自定义视图）；`src/client/index.tsx` 通过 `ctx.slots.inject` 注册 `conversation.session.header.utilities` 和 13 个 `tool.call.toolview` key，`inject` 增加 `layout`，`styles.ts` 增加 DSH chrome 样式。无 server API、schema 或新依赖。
- 会话头部（UI-5A）：打开已开始会话后，头部按钮可切换到 Angelica 面板并返回原会话；同步按钮调用 `api.sync()` 并显示成功/无变化反馈，并发保护使连续双击只发一次 POST。
- 工具结果卡（UI-5B）：13 个 Angelica 工具全部注册自定义视图，解析结果 JSON 后按工具显示状态卡、表格、目标卡、键值/结构化内容或错误/空结果回退。自定义卡只出现在对话的过程组，需展开“已完成，用时”和“已调用工具”；DSH 轨迹 tab 仍显示原生原始 JSON。
- 验证：隔离测试 profile 真实 Chrome + CDP（7 个历史会话、无新模型轮次）27 项核心断言全部通过、控制台 0 诊断；测试库 4,666 observations / 35 sessions / 9 batches / 0 goals 未变，生产库未写入；首轮实际工具调用覆盖 11/13（缺 `angelica_add_concept`、`angelica_review_concept` 的真实调用）；同日后续补测见下条。构建 `lib/client.js` 641,146 字节。详见 [UI-5A/UI-5B 验收](../docs/健康教练-会话头部与工具结果-验收-20261222.md) 与 [证据](../docs/evidence/ui5-header-toolview-20261222.json)。
- 清理与限制：测试服务已停止，测试 profile 凭据未修改；生产库未写、轮询保持关闭，新客户端需重启生产 DSH 加载。空白会话不显示 header；轨迹 tab 非自定义视图；测试在 1440×1200 深色下，未重跑 preset 切换。
- 后续补测（2026-12-22）：在真实健康教练会话中验证 `angelica_add_concept` 与 `angelica_review_concept`：3 次写入审批（拒绝不落库、add 允许后 pending、review 允许后 active），native 自定义卡 11/11 可见；真实 E2E 核心断言 50/50。主 E2E 在 native 侧栏查找新建会话时受测试 profile workspace 索引限制，native 卡片用临时 workspace 补录验证后已还原；测试凭据已恢复，无源码/API/schema 变更，生产库未由本测试写入。合并真实调用覆盖 13/13。详见 [指标概念新增与审核验收](../docs/健康教练-指标概念新增与审核-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-add-review-concepts-20261222.json)。

## P0 后续：健康教练会话工作区（2026-12-22，版本 0.6.0）

- 根因与修复：健康教练创建会话时原只传 `agentPreset`，缺少 `workspaceId`，因此会话不登记到任何 DSH workspace，原生侧栏按工作区分组时找不到。现在创建前先经 `workspaces.initializeDefault` 取得默认工作区，再调用 `sessions.create({ workspaceId, agentPreset: HEALTH_COACH_AGENT_PRESET })`；默认接口返回空时才退到现有工作区列表第一项。改动 `src/client/health-coach.ts`、`src/client/app.tsx`、`src/client/index.tsx`、`package.json`（`dsh.client.inject` 加入 `@deepseek-ai/dsh-api-workspace-controller`）；无新增 npm 依赖、无 schema/HTTP 变更，工具仍 13 个，版本保持 0.6.0。构建通过，`lib/client.js` 642,042 字节。
- 验证：隔离测试 profile 真实模型 E2E 重跑 **59/59**，3 次写入门禁审批（add 拒绝、add 允许、review 允许）；native 侧栏无需临时补录 workspace 即可找到新会话，打开后 8/8 张工具卡可见（含 add 拒绝错误卡、add pending 卡、review active 卡）；测试库回到 108 active / 4,666 observations 基线，测试服务停止、测试凭据与 workspace 已恢复，生产库未由 P0 写入。见 [P0 后续验收](../docs/P0-后续事项-验收-20261222.md) 与 [P0 证据](../docs/evidence/p0-follow-up-20261222.json)。
- P0-2：生产 iWatch 批次 12（`rowsRead=351`、`inserted=101`、`updated=23`、`unchanged=227`）与 [iWatch 验收](../docs/小米健康数据导入-验收-20261222.md) 中「15:14 快照后仍 351 行待同步」一致；`watch_poll_enabled=0`，启动/定时器同步关闭，计划任务/启动项未见 sync 调用；高置信为手动同步，但接口无请求级调用者审计。
- P0-3：生产 DSH host 于 2026-12-22 15:42:36 重启（晚于 UI-5A/5B 证据生成）；UI-5A/5B 已加载。P0 工作区客户端已随 2026-12-22 18:46 的生产重启加载，用户已于 2026-12-22 确认 P0 正常；健康教练侧栏拖拽调宽构建于 19:01，尚需再次重启 DSH 加载。
- DSH 原生侧栏隐藏无消息的空白会话（当前选中项除外）；新建的健康教练会话在有对话后才显示为侧栏行。这是 DSH 原生行为，不是 workspace 登记失败。
- 旧 UI-5A/5B 与添加/审核验收/证据保持历史快照；本次 P0 结果见新验收与证据。

## 健康教练侧栏拖拽调宽（2026-12-22，版本 0.6.0）

- 需求与结论：用户于 2026-12-22 确认 P0 正常后提出，让 Angelica 右侧健康教练侧栏可拖拽适应版面。已实现并在隔离测试 profile 真实 Chrome 通过 28/28；生产客户端尚未加载本次构建。
- 实现：`src/client/health-coach-chat.tsx` 新增宽度存储键、读写/清除函数与 `measureHealthCoachRailLimits`（:47-133），在 `HealthCoachChatRail` 中加入宽度状态、指针拖拽、键盘/双击处理和 ResizeObserver（:585-612、:636-729），并在 aside 上输出 `--ag-coach-width` 与手柄（:1141、:1162-1163）；`src/client/styles.ts` 为 `.angelica-coach-rail` 接入宽度变量、增加 `.angelica-coach-resizer` 及小屏隐藏规则（:5336-5388、:6050-6073）。宽度范围 320–720px；并排时主视图至少 520px，≤1279px 使用抽屉，≤600px 全宽且隐藏手柄；支持 ArrowLeft/ArrowRight/Home/End、双击恢复默认、localStorage 持久化与重开恢复。无新增 API/schema/工具/依赖，版本保持 0.6.0，`lib/client.js` 653,202 字节。
- 验证：隔离测试 profile 真实 Chrome headless + CDP 28/28 项通过（拖拽加宽 380→476、主区 780→684；重开恢复 476；ArrowRight 460；Home 320；End 640；双击复位 380 并清除存储；1100px 抽屉 400→460；560px 全宽 504 且隐藏手柄；无横向溢出；状态计数未变），控制台 0 诊断。测试服务已停止、调试脚本已删除、测试凭据与 workspace 已恢复；测试 profile workspace 保留空白测试会话（104→108），生产库未由本次测试写入。测试脚本 `.m1/health-coach-rail-resize-check.mjs`，结果 `.m1/health-coach-rail-resize-check-result.json`。
- 测试环境注意：测试 profile 首次显示 DSH「开始使用」引导层（无模型凭据），其遮罩拦截了第一次拖拽；测试 harness 关闭引导层后通过，产品代码未因此修改。另一个测试等待条件改用产品同源的 `clientWidth`。
- 生产状态：当前生产 host 启动于 2026-12-22 18:46:58（已加载 P0 修复并获用户确认），本次构建于 19:01:37，需再次重启 DSH 加载。详见 [侧栏拖拽调宽验收](../docs/健康教练-侧栏拖拽调宽-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-rail-resize-20261222.json)。

## 健康教练原生对话与 DSH 设置（P1，2026-12-22，版本 0.6.0）

- 需求与结论：用户于 2026-12-22 批准 P1-A/B/C：完整健康教练对话迁至 DSH 原生 ChatView，右侧教练栏只做快速入口/历史摘要；DSH 设置中增加 Angelica 设置节；覆盖主题/布局/键盘/陈旧草稿/写入门禁/侧栏与重启持久化。隔离测试 profile 真实 Chrome headless + CDP 验证：原生对话/设置 16/16、主题/布局/键盘/陈旧草稿 11/11、侧栏拖拽回归 28/28、写入门禁单测 11/11（合计 66/66），浏览器异常/诊断 0，Host 重启后设置持久化通过。
- 实现：`src/client/health-coach.ts` 增加 `HealthCoachUiWorkspace`/`openHealthCoachConversation`，`app.tsx` 用 `uiWorkspace.openSession` 打开原生对话；新建会话先解析默认工作区；侧栏打开不自动建会话。`health-coach-chat.tsx` 保留快速入口、历史、拖拽调宽和页签持久化，移除自定义聊天与审批 UI。`settings-section.tsx` 新增 DSH `settings.section`（id `angelica`，order 40）同步/工具权限/诊断页；`status.ts`/`web.ts`/`api.ts` 增加 `write_tools_enabled`、`writeToolsEnabled` 与 `POST /api/angelica/write-tools`；`tool-gate.ts` 在只读模式下拒绝全部 Angelica 写工具，可写时所有会话仍逐次审批；`styles.ts` 用 `body[data-ds-dark-theme]` 适配显式深色并补 560px 响应式。`package.json` 的 client inject 增加 ui-workspace 与 ui-settings；无新增 npm 依赖或 schema 变更（工具仍为 13 个）。
- 验证与数据：原生对话侧栏不自动建会话、新建会话进入默认工作区原生对话、历史会话可见工具卡并可跨页面/刷新恢复、失效会话明确回退；设置节支持草稿、撤销、重新读取、保存前确认、刷新后持久化与手动同步；显式浅色/深色分别覆盖相反的 OS 偏好；560px 设置节与主界面无裁剪/横向溢出；键盘 Space 可切换开关；陈旧草稿在重新读取时保留。测试 profile 的 `lib/client.js` 构建为 673,896 字节，结果与截图见 [原生对话与 DSH 设置验收](../docs/健康教练-原生对话与DSH设置-验收-20261222.md) 与 [证据](../docs/evidence/p1-health-coach-native-settings-20261222.json)。
- 生产与清理：生产 host PID 20816 启动于 2026-12-22 18:46:58；P1 构建于 20:24:30，只读状态没有 `writeToolsEnabled`，仍需用户重启 DSH 加载。侧栏拖拽调宽已包含在 P1 构建中。测试服务 62787/49904 已停止；测试库从 4,666 观测/9 批次增至 5,537/12（测试 profile 手动同步与首轮测试副作用），workspace 会话 108→112；测试凭据仍为 161 字节无模型 provider；生产库未写入，生产 DSH 未重启。
- 生产加载收尾（2026-12-23）：用户 2026-12-22 23:52:21 重启后，host PID 38540、GUI `http://127.0.0.1:64769`，只读 status 返回 HTTP 200 且 `writeToolsEnabled=true`、`pollingEnabled=false`；5,941 观测 / 53 已观测特征 / 5 来源 / 13 批次 / 108 启用指标，lastSync batch 13 `apple_watch` docker-cp（读取 846、新增 716、更新 10、未变 120；`2026-12-22T15:52:55.912Z`），构建仍为 673,896 字节。生产 Web 根路径 401（需要启动令牌会话），本轮未做生产登录态页面验收，未写入生产库。证据见 [P1 生产加载收尾证据](../docs/evidence/p1-production-closeout-20261223.json)。
- 局限：测试 profile 无模型凭据，未重跑真实模型 goal/工具调用；原生历史工具卡、写入门禁、Host 设置接口与 13 工具启动清单已覆盖。P1 设置节仍通过 app_settings HTTP，不是 DSH 配置字段/设置卡；生产 P1 后端已加载，但生产前端页面需要启动令牌会话，未自动化验收。

## 健康档案基本信息（2026-12-23，版本 0.6.0）

- 需求与结论：用户于 2026-12-23 确认只做单档案基本信息编辑，年龄由出生日期自动计算，多档案暂不开发；身高/体重/BMI 仍来自观测，通用健康指标手动录入不在本轮范围。版本保持 0.6.0、schema v3、13 个工具、无新依赖。
- 实现：`src/profile.ts` 扩展 `AngelicaProfile` 的姓名、性别、出生日期、血型字段与类型/长度/枚举/日期范围校验；新增 `src/profile-store.ts`，把数据保存到现有 `app_settings` 的 `profile_basic`，不新增表或 schema 迁移；`src/status.ts`、`src/web.ts`、`src/tools.ts` 让 `/api/angelica/status`、`/api/angelica/profiles` 与 `angelica_status` 返回扩展字段，并新增 `PATCH /api/angelica/profile`。该 API 是用户直接编辑档案，不受 Angelica 工具写入门禁影响。Client 新增 `profile-form-modal.tsx`；`overview-rail.tsx` 的「基本信息」卡片增加始终可见的「编辑」入口，编辑弹窗含姓名/性别/出生日期/血型；年龄按当前本地日期由出生日期计算且不落库，保存后刷新卡片、顶栏和档案列表，空姓名回退「未设置」，新增失败显示错误并保留输入。`api.ts`、`format.ts`、`app.tsx`、`settings.tsx`、`styles.ts` 配套更新。
- 验证：隔离测试 profile 真实 Chrome headless + CDP：基本信息 UI 7/7（含保存后遮挡/命中测试，弹窗修复为抬升 `.angelica-overview-rail.is-modal-open` z-index）、API 16/16、工具 8/8；P1 原生对话/设置 16/16、侧栏拖拽 28/28、写入门禁单测 11/11（合计 86/86），浏览器异常/错误日志 0；Host 重启后档案字段持久化通过。测试用 `npm run typecheck && npm run build` 与 `lib/client.js` 685,704 字节、hash 见验收文档；结果、截图见 [健康档案基本信息验收](../docs/健康档案-基本信息-验收-20261223.md) 与 [证据](../docs/evidence/profile-basic-20261223.json)。
- 生产与清理：生产 host PID 38540 启动于 2026-12-22 23:52:21，GUI `http://127.0.0.1:64769`；只读 status 当前仍只有 `id`/`displayName` 档案字段，未加载 2026-12-23 00:30:47 的新构建；生产库未写入、生产 Host 未重启，需用户重启 DSH 后加载。测试服务 55735 已停止；测试库最终 5,626 观测/53 已观测特征/5 来源/13 批次/108 active concepts，workspace 会话 112→113（P1 回归手动同步的隔离副作用），测试 profile 已恢复默认档案。
- 局限：本专项 UI 在 1440×1200 深色 Chrome headless 下验证，未另跑浅色/窄屏下的基本信息弹窗专项；主题与响应式复用 P1 已验收的 Modal/设计令牌与 P1 布局回归。

## 健康模块重构与日常自测（2026-12-23，版本 0.6.0）

- 需求与结论：用户确认 Apple Watch 为主数据、手动自测仅作补充，小米历史只读参考；健康页只做日常活动、睡眠、日常自测、医疗入口四卡片；概览的每日汇总/公式/评分暂缓，不设临时入口；全部概念与原始观测统一放入「更多 → 全部数据」，移除顶层医疗。版本保持 0.6.0、schema v3、13 个工具、无新增依赖。
- 实现：新增 `src/self-test-spec.ts`、`src/self-test.ts` 与 `/api/angelica/self-test` 的 GET/POST/PATCH/DELETE；只读写 `source=manual` 的允许清单项目，支持体重/身高/体脂率/骨骼肌量/内脏脂肪等级/成对血压，禁止修改设备与导入历史。`/api/angelica/trend` 增加可选 `source` 过滤。Client 新增 `src/client/health.tsx` 与 `self-test-form-modal.tsx`：健康页四卡片、Apple Watch/小米来源切换、原生睡眠分期真实空态、自测记录增改删、按最近手动身高体重即时推导并标注 BMI（不落库）；`data.tsx` 增加全局统计并更名「全部数据」；`pages.tsx`/`app.tsx`/`settings.tsx`/`settings-section.tsx`/`training.tsx` 同步导航与文案（运动、Apple Watch 快照、小米历史训练只读）。
- 验证：隔离测试 profile 真实 Chrome headless + CDP：健康 UI 64/64、Host API 16/16，Host 重启后自测记录持久化通过；浏览器未捕获异常 0、未预期错误日志 0（保留 1 条故意非法血压的预期 400）。`npm run typecheck && npm run build` 通过；`lib/client.js` 689,737 字节，构建时间 2026-12-23 02:17:38 +08:00。测试库最终 5,626 观测/13 批次/12 条自测，测试服务全部停止。详见 [健康模块重构与日常自测验收](../docs/健康模块重构与日常自测-验收-20261223.md) 与 [证据](../docs/evidence/health-hub-20261223.json)。
- 生产与清理：生产 host PID 2972 启动于 2026-12-23 00:44:07，GUI `http://127.0.0.1:65215`；只读 status HTTP 200（5,941 观测/53 已观测特征/5 来源/13 批次/108 active concepts），`/api/angelica/self-test` 为 401；新构建尚未加载，生产库未写入，需用户重启 DSH 后生效。
- 局限：当前 Apple Watch 导出的 `watch.db` 未包含 Core/Deep/REM 等睡眠分期，健康页显示真实空态，需导出端补齐；医疗仅保留入口，报告导入模型未实现；概览、每日汇总与评分未实现；手动自测只允许本轮 6 类项目，其他 manual 历史记录只读；健康页专项在 1440×1200 深色下验证，未重跑 P1/侧栏回归。
- 后续变更（2026-12-23）：本节的 Apple Watch/小米来源切换、开发说明文案、Xiaomi 来源展示及旧版健康卡片固定顺序已在本轮界面精简中调整；历史数据只读保留。

## 健康界面精简与可调布局（2026-12-23，版本 0.6.0）

- 需求与结论：用户要求 Xiaomi 历史在 UI 中弃用但只读保存供 agent 查询，删除健康页开发说明文字，健康卡片可拖动，个人总览与健康主区可调整布局；确认设计为全 UI 隐藏 Xiaomi、停用新增导入、健康相关页面一起精简文案、卡片先做拖拽排序并抽通用机制、总览/主区拖拽调宽 + 自动适配、localStorage 持久化。版本保持 0.6.0、schema v3、13 个工具、无新增依赖/表。
- 数据与 API：新增 `src/source-filter.ts`；`listObservations`、`buildAngelicaStatus`、`buildAngelicaTrend`、概念/观测浏览、训练日/汇总与 `/api/angelica/status`、`/trend`、`/concepts`、`/observations`、`/training`、`/training/summary` 支持可选 `excludeSources`；不传时仍返回完整历史（agent/API 可查询）。Client API 对上述 UI 读取统一附加 `excludeSources=xiaomi`。停止 `import:xiaomi` 命令并删除导入 CLI；历史库与 `src/business/xiaomi-import.ts` 保留，不修改历史数据。
- 健康页与拖动：移除来源切换和说明/空态长文案，健康趋势固定 Apple Watch；新增 `src/client/sortable-card.tsx`，HealthPage 四个卡片支持鼠标/触控 Pointer Events 和 Alt+↑/↓ 键盘排序，顺序存 `localStorage`（`angelica.health.card-order.v1`）；仅保存顺序，不改变卡片尺寸。
- 工作区布局：新增 `src/client/workspace-resize.ts`，在个人总览与主内容区之间加入可拖拽分隔条，适用于全部主内容页；支持指针拖拽、ArrowLeft/ArrowRight/Home/End、双击恢复默认，左侧 280–640px、主区最小 420px、默认 40%，存 `angelica.workspace.overview-width`；≤980px 或 compact/教练紧凑布局自动隐藏。健康卡片用容器查询在 600px 处切换单/双列；右侧健康教练栏保留原有独立调宽。
- 清理与删除：All Data 的全局统计/来源筛选与 Training 来源文案随之过滤；删除 `scripts/import-xiaomi-csv.mjs` 与 `package.json` 的 `import:xiaomi`；清理健康自测弹窗/数据页/训练页等开发者说明文字（源码注释保留原因）。`format.ts` 内部来源标签映射保留，不向 UI 渲染。
- 验证：隔离测试 profile `angelica-m1` 真实 Chrome headless + CDP：UI 73/73、Host API 10/10；浏览器未捕获异常 0、错误日志 0、控制台错误 0；UI 读取请求 58 个全部带 `excludeSources=xiaomi`。测试库基线/最终 5,626 观测/53 已观测特征/5 来源/13 批次/108 active、12 条自测；默认 API 仍可见 xiaomi 1,149 条，排除后为 4,477 条/36 特征/4 来源/12 批次。拖拽、键盘排序、刷新/切页持久化、调宽拖拽/键盘/重置、窄屏与健康单双列切换均通过。
- 生产与清理：生产 host PID 31492（GUI `http://127.0.0.1:64678`）启动于 02:21:51；构建 `lib/client.js` 699,787 字节、SHA-256 `b55eca224ddb90a0852a6b467e020ca7106958c2585e0836a55e9439f3e2fc0a`、构建时间 03:21:53。只读 status 为 5,941 观测/53 特征/5 来源/13 批次/108 active，且 `excludeSources=xiaomi` 仍返回相同结果，说明新 server 代码尚未加载，需用户重启 DSH；生产库未写入、未重启。测试服务端口 61811 已停止；测试 UI 未调用任何写接口。
- 局限：目标页进度仍沿用全来源计算（当前测试与生产 goals 均为 0，本轮未改）；Xiaomi 排除仅作用于 UI 客户端请求，agent 与直接 API 默认保留历史；当前仅健康页接入卡片排序；布局仅在 1440×1200/900×1200 深色 Chrome headless 验证。
- 详见 [健康界面精简与可调布局验收](../docs/健康界面精简与可调布局-验收-20261223.md) 与 [证据](../docs/evidence/health-ui-redesign-20261223.json)。

## 健康教练侧栏内嵌对话（2026-12-23，版本 0.6.0）

- 需求与结论：用户报告健康教练在侧栏中的对话会直接跳转 DSH 原生栏，无法一边查看 Angelica【健康】一边对话。P1（2026-12-22）曾有意把完整对话迁至 DSH 原生 ChatView，本轮恢复侧栏内嵌对话；版本保持 0.6.0、schema v3、13 个工具、无新增依赖。
- 实现：新增 `src/client/health-coach-rail-session.ts`，通过 `sessions.retain`、会话/事件源/状态订阅恢复真实对话、流式回复、工具进度、取消与审批；新增 `src/client/health-coach-markdown.tsx` 的零依赖轻量 Markdown 渲染。`health-coach-chat.tsx` 恢复消息列表、输入区、审批卡与连接/创建错误状态，历史选择与「新对话」留在侧栏；`app.tsx` 移除自动 `openHealthCoachConversation` 跳转，打开侧栏且无存储会话时自动创建；`styles.ts` 调整底部审批卡与输入区布局。保留拖拽调宽、页签与宽度持久化，`openHealthCoachConversation` 仅保留为未自动调用的导出。
- 验证：隔离测试 profile 真实 Chrome headless + CDP 与真实模型：侧栏回归 28/28、历史切换 13/13、写入门禁 27/27（三个结果文件诊断均 0），覆盖自动创建、真实模型往返、消息/流式/进度、历史切回、关闭重开、900px 抽屉、560px 全宽、深浅色、审批拒绝不写入与允许一次。`npm run typecheck && npm run build` 通过；`lib/client.js` 732,141 字节、SHA-256 `f8975751f44c976de4af78a862bfc752219a4694a26afded6077585988f6c732`。测试库清理后 5,626 观测 / 108 active concepts / 53 observed features / 5 sources / 13 batches。
- 生产与清理：测试服务（job `win-bash-30518aa274774be1`，端口 59257）已停止，测试 profile 凭据已恢复且临时备份已删除，测试库临时观测已清理（写入门禁测试 id 5627 已删除）；生产库未写入、生产 DSH 未重启。生产只读状态为 6,553 观测 / 57 特征 / 5 来源 / 15 批次 / 108 active concepts（时区 Asia/Shanghai），当前 Host PID 22928 启动于 2026-12-23 15:09:44 +08:00，早于本次 17:34:46 +08:00 构建，需用户重启 DSH 加载新客户端。
- 局限：未提供原生对话快捷按钮；历史列表不增加搜索/删除/重命名/分页；未单独注入停止后最终态或连接错误的故障测试；Markdown 仅支持轻量语法子集，不支持原始 HTML。
- 详见 [健康教练侧栏内嵌对话验收](../docs/健康教练-侧栏内嵌对话-验收-20261223.md) 与 [证据](../docs/evidence/health-coach-rail-chat-20261223.json)。

## 训练计划手动管理（2026-12-23，版本 0.6.0）

- 需求与结论：从下一步计划继续开发，本轮实现训练计划的手动创建、编辑与删除，以及每日计划项管理；版本保持 0.6.0、schema v3、13 个工具、无新增依赖。当轮导入/代理计划保持只读（后续 AI 建议确认写入已允许新确认的 agent 无批次计划编辑/删除；旧导入计划仍只读），AI 建议写入不在本轮范围内。
- 实现：`src/business/training.ts` 新增训练计划 CRUD 与校验（手动计划 `source=manual`、`batch_id=NULL`；非手动或带批次计划返回 409 `read-only-record`）；`src/web.ts` 新增 `/api/angelica/training/plans` 的 GET/POST/PATCH/DELETE；`src/client/api.ts` 增加计划类型与方法；新增 `src/client/training-plan-modal.tsx` 的计划列表/编辑表单；`src/client/training.tsx` 计划卡增加「管理计划」入口并刷新训练日与周统计；`src/client/styles.ts` 增加计划管理样式。编辑采用全量替换并保留已有计划项 ID；删除计划会级联删除计划项；计划项状态不会自动生成训练记录。
- 验证：隔离测试 profile 真实 Chrome headless + CDP：计划 API 54/54、计划 UI 31/31、既有 UI 宽回归 73/73，浏览器异常/错误日志 0。覆盖只读计划拒绝编辑/删除、计划项空/越界/非法状态校验、新建/编辑/删除、全量替换保留/移除/新增计划项，以及健康/饮食/训练/设置页面回归。`npm run typecheck && npm run build` 通过；`lib/client.js` 764,059 字节、SHA-256 `e0fff43377add898e3a481bf4ef81fbd2a2baafe98cb82e0527762569e28b211`。测试库最终 108 active concepts / 5,626 观测 / 53 observed features / 5 sources / 13 batches，训练计划 1 个（原 AI 计划）。
- 生产与清理：测试服务（job `win-bash-82500659cf8d48e1`，端口 53471）已停止，端口已关闭；临时计划已删除，2030-02-10 无计划项和训练记录遗留。生产库未写入、生产 DSH 未重启；生产只读状态为 6,553 观测 / 57 特征 / 5 来源 / 15 批次 / 108 active concepts（Asia/Shanghai），Host PID 6576 启动于 2026-12-23 22:07:32 +08:00，早于本次 22:36:22 +08:00 构建；生产 `/api/angelica/training/plans` 当前返回 401，需用户重启 DSH 加载。
- 局限：仅在 1440×1200 深色主题验收；未单独覆盖浅色、窄屏和触屏；AI 计划转换、计划版本历史、撤销和拖拽排序未做（agent 无批次计划编辑已由后续 AI 建议确认写入开放）；计划项状态与训练记录保持分离。
- 详见 [训练计划手动管理验收](../docs/训练计划手动管理-验收-20261223.md) 与 [证据](../docs/evidence/training-plan-20261223.json)。

## AI 建议确认写入（2026-12-23，版本 0.6.0）

- 需求与结论：用户要求继续 M3/P6 收尾，实现 AI 训练计划/饮食建议经确认后写入，来源 `agent`，不后台自动写入。版本保持 0.6.0、schema v3，工具 13→15，无新增依赖、表或 HTTP 路由。
- 实现：新增 `angelica_create_training_plan`（标题、起止日期、计划项、备注）与 `angelica_create_diet_entry`（日期、时间、餐次、食物项、备注），健康教练在确认前必须列出完整内容；两个工具走 Host 既有 `tools/pre-execute` 审批门禁，审批卡显示结构化计划/餐次与 `AI（agent）` 来源。计划工具调用 `createTrainingPlan(..., 'agent')`，饮食工具调用 `createDietEntry(..., 'agent')`，均写入 `source=agent`、`batch_id=NULL`；不产生观察值或训练记录。
- 来源规则：`manual` 与 `agent` 且无批次的训练计划/饮食记录可管理，编辑保留来源；导入/迁移或带批次记录仍只读（旧 AI 计划 id 1、batch 5 仍只读）。服务端 `/training/plans`、`/diet` 手动写入仍默认 `manual`。
- 客户端：`tool-view.tsx` 注册新工具标题、字段与结果；`health-coach.ts` 增加工具标签；饮食删除确认改为通用文案；训练计划管理仍由 `plan.editable` 决定入口；`cordis.patch.yml` 健康教练规则更新。`angelica_add_observation` 的来源默认值本轮未改动。
- 验证：隔离 profile `angelica-m1`，真实 Chrome headless + 真实 DeepSeek 模型 E2E 与直接测试：直接工具/门禁 24/24、真实模型 E2E 53/53、训练计划 API 54/54、UI 31/31、既有宽回归 73/73，诊断和 errors 0。E2E 覆盖计划允许一次、饮食拒绝、饮食允许一次，审批卡在侧栏底部、无模态遮挡、拒绝不写、允许后来源 agent/无批次且可编辑/可删除；测试记录已清理。构建 `lib/client.js` 767,363 字节、SHA-256 `9b516fee73ec425ca16e8e50917955721899a23b4936cd8b85c4a3e9897f9cf9`。
- 生产与清理：测试服务（job `win-bash-baf5aa7aadab484b`，端口 52158）已停止，端口 52158 已关闭；测试凭据恢复为 161 字节并删除备份；测试库最终 108 active concepts / 5,626 观测 / 53 已观测指标 / 5 来源 / 13 批次 / 1 个旧 AI 计划。生产库未写入、生产 DSH 未重启（Host PID 6576 启动于 22:07:32 +08:00，早于本次 23:15:47 +08:00 构建）；新工具与训练计划路由需重启加载。生产 `/api/angelica/training` 与 `/summary` 为 HTTP 200，`/training/plans` 当前为 401。
- 局限：没有独立待确认建议队列或审批历史；未提供 AI 更新/删除、食物库/计划/饮食读取工具；不通过食物库 ID 换算营养；`angelica_add_observation` 仍默认 manual；长待写内容需要在侧栏中滚动查看按钮；E2E 在最终 rebuild 前运行，之后未修改源码，最终 build 后重跑了直接测试/回归但未再调用真实模型；生产仍需重启。
- 详见 [AI 建议确认写入验收](../docs/AI建议确认写入-验收-20261223.md) 与 [证据](../docs/evidence/ai-suggestion-write-20261223.json)。

## 下一步

1. M2 已验收（2026-12-21）：新库 214/214 匹配，生产轮询开启，`hime2trail-daily` 已禁用，每日主库备份已建立。
2. M3 业务层与 UI-4（2026-12-21，0.6.0）已实现并在测试 profile 验证；生产主库已迁移，生产 desktop 已重启确认 0.6.0（含 UI-4/版面调整）（见 `../docs/M3-验收-20261221.md`）。
3. 版面调整与极简 UI（2026-12-21，0.6.0）已在测试 profile 通过验收（见 `../docs/布局调整验收-20261221.md`）；生产 desktop 已重启确认版面调整版 0.6.0 并加载 PHA Stage 1 工具；上一阶段健康教练入口已可见；右侧教练栏、历史记录、目标页面、写入确认门禁与刷新恢复后来已随 2026-12-22 18:46 的生产重启加载。仍待：DSH 插件配置页/配置字段写入（原 UI-3 计划；P1 已实现 Angelica 设置节）、多档案隔离与切换、医疗资料接口。
4. PHA 解读层 Stage 1（2026-12-21，0.6.0）已实现并通过合成/边界/真实测试库验证（见 `../docs/PHA阶段1-验收-20261221.md`）；生产库未改，所有者已重启加载 PHA Stage 1 工具。
5. 健康教练 agent preset 与评估集（2026-12-21，0.6.0）已实现，测试 profile 9/9 通过（见上）；生产 desktop 已可见健康教练入口。
6. UI-5 第一阶段健康教练右侧教练栏、历史记录、目标管理、工具级写入确认与刷新恢复（2026-12-22，0.6.0）已实现；目标 API 87/87、目标 UI 29 项核心断言、写入门禁 27 项核心断言、健康教练目标/恢复 60 项核心断言（三项浏览器专项各另有 1 项诊断检查通过）、健康教练评估 9/9、侧栏回归 28 项核心断言、历史记录专项 13 项核心断言通过；生产 desktop 已于 2026-12-22 18:46 重启加载新客户端（见新节与 [目标管理与写入确认验收](../docs/目标管理-写入确认与会话恢复-验收-20261222.md)、[右侧教练栏验收](../docs/健康教练-右侧教练栏-验收-20261222.md)、[历史记录验收](../docs/健康教练-历史记录-验收-20261222.md)）。
7. 小米健康 CSV 导入（2026-12-22，0.6.0）已实现并应用生产，CLI 默认 dry-run/备份并支持 `--update-existing`；生产批次 10、active xiaomi 1,470，备份与验证通过。后续 iWatch 新数据导入测试已完成（2026-12-22，批次 11 读取 253 行、新增 143 条、更新 5 条；第二轮无写入，轮询保持关闭）。见 [小米健康数据导入验收](../docs/小米健康数据导入-验收-20261222.md) 与 [小米 CSV 证据](../docs/evidence/xiaomi-csv-import-20261222.json)、[iWatch 新数据导入证据](../docs/evidence/iwatch-new-data-import-20261222.json)。
8. UI-5A 会话头部入口与 UI-5B 工具结果卡片（2026-12-22，0.6.0）已实现：隔离测试 profile 真实 Chrome + CDP 7 个历史会话、27 项核心断言全部通过、控制台 0 诊断；首轮 11/13 工具实际覆盖，同日后续补测 add/review（3 次写入审批、native 卡 11/11 可见）后合并覆盖 13/13；测试库计数未变、生产库未由本测试写入，新客户端需重启生产 DSH 加载（本轮无源码变更）；后续 P0 已修复工作区会话绑定并重跑 E2E 59/59；生产 DSH 已于 2026-12-22 15:42 重启加载 UI-5A/UI-5B；P0 修复已随 2026-12-22 18:46 的生产重启加载并获用户确认，详见上文 P0 后续与 [P0 后续验收](../docs/P0-后续事项-验收-20261222.md)。见 [UI-5A/UI-5B 验收](../docs/健康教练-会话头部与工具结果-验收-20261222.md) 与 [证据](../docs/evidence/ui5-header-toolview-20261222.json)；补测见 [指标概念新增与审核验收](../docs/健康教练-指标概念新增与审核-验收-20261222.md) 与 [证据](../docs/evidence/health-coach-add-review-concepts-20261222.json)。
9. 后续 UI 与功能：完整 UI-5 剩余项、UI-6 DSH 原生右侧面板/通知、UI-7 业务/PHA UI、PHA 后续扩展（额外图表、人体可视化等；M4 第四步第一版 PHA 概览、受控来源/引用、轻量健康记忆、四旅程与 PHA UI 已实现；PHA 报告库 v1（周报）已实现）。
10. P1 健康教练原生对话与 DSH 设置（2026-12-22，0.6.0）已实现：原生对话/设置 16/16、主题/布局/键盘/陈旧草稿 11/11、侧栏回归 28/28、写入门禁单测 11/11（合计 66/66），并在 Host 重启后验证设置持久化；生产后端已于 2026-12-22 23:52 随用户重启加载（只读 status 的 `writeToolsEnabled=true`），生产页面需要启动令牌会话、尚未自动化验收。详见 [原生对话与 DSH 设置验收](../docs/健康教练-原生对话与DSH设置-验收-20261222.md)、[证据](../docs/evidence/p1-health-coach-native-settings-20261222.json) 与 [生产加载收尾证据](../docs/evidence/p1-production-closeout-20261223.json)。

11. 健康档案基本信息手动编辑（2026-12-23，0.6.0）已实现：P1 回归 16/16、侧栏 28/28、写入门禁 11/11，基本信息 UI 7/7、API 16/16、工具 8/8（合计 86/86），Host 重启持久化通过；生产 Host 需重启加载。详见 [健康档案基本信息验收](../docs/健康档案-基本信息-验收-20261223.md) 与 [证据](../docs/evidence/profile-basic-20261223.json)。

12. 健康模块重构与日常自测（2026-12-23，0.6.0）已实现：健康 UI 64/64、API 16/16，Host 重启持久化通过；Apple Watch 原生睡眠分期依赖当前导出数据，当前显示真实空态；生产 Host 需重启 DSH 加载。详见 [健康模块重构与日常自测验收](../docs/健康模块重构与日常自测-验收-20261223.md) 与 [证据](../docs/evidence/health-hub-20261223.json)。

13. 健康界面精简与可调布局（2026-12-23，0.6.0）已实现：Xiaomi UI 隐藏但历史只读保留，`import:xiaomi`/导入 CLI 停用；健康卡片 Pointer Events + 键盘拖拽排序与 localStorage 持久化；个人总览/主区可拖拽调宽并随容器宽度切换健康单/双列；UI 73/73、API 10/10，测试服务已停止。生产 Host 需重启 DSH 加载（当前 PID 31492，启动于 02:21:51；构建 03:21:53）。详见 [健康界面精简与可调布局验收](../docs/健康界面精简与可调布局-验收-20261223.md) 与 [证据](../docs/evidence/health-ui-redesign-20261223.json)。

14. 健康教练侧栏内嵌对话恢复（2026-12-23，0.6.0）已实现：P1 的自动跳转 DSH 原生对话改为侧栏内聊天，历史切换/新对话保持在 Angelica 内，健康页同屏，自动创建、流式回复、工具进度/停止、审批与轻量 Markdown 均恢复；侧栏 28/28、历史 13/13、写入门禁 27/27，测试库清理后 5,626 观测；测试服务已停止、凭据已恢复，生产 Host 需重启加载（当前 PID 22928，启动早于本次构建）。详见 [健康教练侧栏内嵌对话验收](../docs/健康教练-侧栏内嵌对话-验收-20261223.md) 与 [证据](../docs/evidence/health-coach-rail-chat-20261223.json)。

15. 训练计划手动管理（2026-12-23，0.6.0）已实现：训练页计划管理弹窗支持手动新建/编辑/删除计划及每日计划项，导入/代理计划只读；API 54/54、UI 31/31、既有宽回归 73/73，测试库清理后 108 active concepts / 5,626 观测；测试服务已停止、端口 53471 已关闭，生产库未写入、生产 Host 需重启加载（当前 PID 6576，启动早于本次构建）。详见 [训练计划手动管理验收](../docs/训练计划手动管理-验收-20261223.md) 与 [证据](../docs/evidence/training-plan-20261223.json)。

16. AI 建议确认写入（2026-12-23，0.6.0）已实现：健康教练新增 `angelica_create_training_plan` 与 `angelica_create_diet_entry`，经 Host 审批卡允许一次后写入，来源 `agent`、`batch_id=NULL`，不产生观察值/训练记录；直接工具/门禁 24/24、真实模型 E2E 53/53、训练计划 API/UI 回归 54/54、31/31、宽回归 73/73；测试服务已停止、端口 52158 已关闭、测试凭据已恢复，生产库未写入、生产 Host 需重启加载（PID 6576，启动早于本次构建）。详见 [AI 建议确认写入验收](../docs/AI建议确认写入-验收-20261223.md) 与 [证据](../docs/evidence/ai-suggestion-write-20261223.json)。

参见 `..\docs\讨论-20261220-DSH插件方案.md`、`..\docs\RFC-001-架构总纲.md`、`..\docs\RFC-002-业务层方案.md`、`..\docs\设计-20261221-DSH-UI增量设计.md`、`..\docs\M3-验收-20261221.md`、`..\docs\布局调整验收-20261221.md`、`..\docs\PHA阶段1-验收-20261221.md`、`..\docs\健康教练-验收-20261221.md`、`..\docs\健康教练-评估集-20261221.md`、`..\docs\健康教练-聊天弹窗-验收-20261221.md`、`..\docs\evidence\health-coach-chat-20261221.json`、`..\docs\健康教练-右侧教练栏-验收-20261222.md`、`..\docs\evidence\health-coach-rail-20261222.json`、`..\docs\健康教练-历史记录-验收-20261222.md`、`..\docs\evidence\health-coach-history-20261222.json`、`..\docs\小米健康数据导入-验收-20261222.md`、`..\docs\evidence\xiaomi-csv-import-20261222.json`、`..\docs\健康教练-会话头部与工具结果-验收-20261222.md`、`..\docs\evidence\ui5-header-toolview-20261222.json`、`..\docs\evidence\iwatch-new-data-import-20261222.json`、`..\docs\健康教练-指标概念新增与审核-验收-20261222.md`、`..\docs\evidence\health-coach-add-review-concepts-20261222.json`、`..\docs\P0-后续事项-验收-20261222.md`、`..\docs\evidence\p0-follow-up-20261222.json`、`..\docs\健康教练-侧栏拖拽调宽-验收-20261222.md`、`..\docs\evidence\health-coach-rail-resize-20261222.json`、`..\docs\健康教练-原生对话与DSH设置-验收-20261222.md`、`..\docs\evidence\p1-health-coach-native-settings-20261222.json`、`..\docs\evidence\p1-production-closeout-20261223.json`、`..\docs\健康档案-基本信息-验收-20261223.md`、`..\docs\evidence\profile-basic-20261223.json`、`..\docs\健康模块重构与日常自测-验收-20261223.md`、`..\docs\evidence\health-hub-20261223.json`、`..\docs\健康界面精简与可调布局-验收-20261223.md`、`..\docs\evidence\health-ui-redesign-20261223.json`、`..\docs\健康教练-侧栏内嵌对话-验收-20261223.md`、`..\docs\evidence\health-coach-rail-chat-20261223.json`、`..\docs\训练计划手动管理-验收-20261223.md`、`..\docs\evidence\training-plan-20261223.json`、`..\docs\AI建议确认写入-验收-20261223.md`、`..\docs\evidence\ai-suggestion-write-20261223.json`、`..\docs\多Agent-第四步-PHA概览与来源记忆评估集-20261225.md`、`..\docs\多Agent-第四步-PHA概览与来源记忆-验收-20261225.md`、`..\docs\evidence\multi-agent-step4-20261225.json`、`..\docs\多Agent-第四步-生产加载与工具卡修复-20261225.md`、`..\docs\evidence\multi-agent-step4-followup-20261225.json`。
