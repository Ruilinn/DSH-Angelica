# DSH-Angelica-phms

> 本地优先的个人健康管理 DSH 插件：每日总览、健康记录、饮食与运动管理、每周复盘，以及角色化 Agent 助手。

当前版本：**1.0.1**

内部包名与插件 ID：`dsh-angelica`

DSH 要求：`>=0.2.1-rc.2`

## 功能概览

- **每日总览**：集中查看睡眠与恢复、运动与体能、饮食与体重，并展开近 30 天趋势。
- **健康记录**：查看日常活动和睡眠，记录体重、身高、体脂率、骨骼肌量、内脏脂肪等级与血压。
- **饮食管理**：按日期记录餐次和食物条目，查看营养汇总与趋势。
- **运动管理**：记录训练、管理训练计划并查看每周统计。
- **每周复盘**：生成周一至周日的健康周报，查看核心指标、七天节奏、变化线索、完整附录和原始记录。
- **目标与记忆**：追踪日、周、月或自定义周期目标，管理健康记忆与参考资料来源。
- **Agent 助手**：通过自然语言查询数据、分析趋势、创建记录或生成周报；写入操作受权限与审批机制保护。

缺失数据不会被补成 0；统计结果会尽量展示样本量、来源与数据充足性。相关分析只描述统计关系，不代表因果关系。

## 安装

### 1. 下载插件包

在 GitHub 仓库的 **Releases** 页面下载最新版本的 `.tgz` 安装包，例如：

```text
DSH-Angelica-phms-v1.0.1.tgz
```

### 2. 安装到 DSH

可以通过 DSH 的插件管理功能安装，或使用与当前 DSH 版本对应的命令行安装方式：

```powershell
dsh plugin add "下载目录\DSH-Angelica-phms-v1.0.1.tgz"
```

如果需要安装到指定 DSH profile，请使用当前 DSH 版本支持的 `--profile` 参数。

### 3. 配置并重启

安装后先检查下方配置，再重启 DSH，使插件、数据库迁移和客户端页面完成加载。重启后通过 DSH 侧栏中的 **Angelica** 入口打开插件。

## 配置

插件支持通过 DSH 插件配置或对应环境变量设置路径。`dataDir`、`databasePath`、`filesDir`、`watchDbPath` 和 `timezone` 会影响数据存储与按日统计口径，首次使用前应重点检查。

| 配置项 | 环境变量 | 用途 |
| --- | --- | --- |
| `dataDir` | `ANGELICA_DATA_DIR` | Angelica 数据目录；默认使用当前用户的应用数据目录 |
| `databasePath` | `ANGELICA_DB_PATH` | SQLite 主数据库路径；默认位于数据目录下 |
| `filesDir` | — | 附件目录；默认位于数据目录下 |
| `timezone` | `ANGELICA_TIMEZONE` | IANA 时区，例如 `Asia/Shanghai`；默认读取系统时区 |
| `watchDbPath` | `HIME_WATCH_DB_PATH` | HiMe `watch.db` 的路径；默认为 `~/.hime/data/watch/watch.db` |
| `watchPollSeconds` | `ANGELICA_WATCH_POLL_SECONDS` | Watch 轮询间隔，默认 30 秒，最小 5 秒 |
| `dockerExe` | `ANGELICA_DOCKER_EXE` | Docker CLI 路径；默认从 PATH 查找 `docker` |
| `watchContainer` | `ANGELICA_WATCH_CONTAINER` | WatchExporter 容器名，默认 `hime-watch-exporter` |

> **部署提示**：Windows 默认数据目录为 `%LOCALAPPDATA%\Angelica`，macOS 为 `~/Library/Application Support/Angelica`，其他系统为 `${XDG_DATA_HOME:-~/.local/share}/angelica`。检测到旧版默认数据库且新目录尚无数据库时，会自动沿用旧目录，避免已有数据看似消失。需要 Apple Watch 同步时，请按实际部署设置 `watchDbPath`；Docker 不在 PATH 中时还应设置 `dockerExe`。不使用 Watch 同步时，可以保持后台轮询关闭。

## 快速开始

### 每日使用

1. 打开 **总览**，查看昨夜睡眠、今日活动、饮食和最近体重。
2. 展开领域卡查看近 30 天趋势、样本量和最新记录。
3. 在 **健康** 中添加日常自测，在 **饮食** 或 **运动** 中补充当天记录。
4. 点击右上角 **Angelica** 打开右侧对话栏，直接描述你的问题或目标。

### 每周复盘

1. 打开 **复盘**，选择已经结束的一周，或留空以使用最近一个完整自然周。
2. 点击 **生成周报**。同一周重复生成会更新原报告并递增修订号。
3. 查看核心指标、七天节奏、变化线索、饮食与训练汇总及完整附录。
4. 如需独立 AI 解读和行动草案，请先确认数据范围与样本限制；草案只有经过单独批准后才会转换为目标或训练计划。

## Agent 角色

| 角色 | 定位 | 写入能力 |
| --- | --- | --- |
| **Angelica（当归）** | 综合协调员，可读取数据、分析问题并委派专家 | 写入总开关开启时，写操作逐次审批 |
| **Poria（茯苓）** | 数据专家：状态、观测、统计、相关与周内规律 | 只读 |
| **Salvia（丹参）** | 知识专家：检索和抓取已启用的参考来源 | 只读 |
| **Cassia（决明子）** | 生活方式与健康教练 | 只读 |

可以直接对 Agent 说：

- “帮我看看最近 7 天的步数和睡眠，列出没有记录的日期。”
- “只读分析最近 30 天睡眠和静息心率的关系，不推断因果。”
- “创建每天 8000 步的目标，先让我确认。”
- “帮我生成上周的健康周报。”

不需要记忆斜杠命令。涉及写入时，请核对审批卡中的指标、数值、日期、单位和来源。

## 数据与隐私

- 健康记录保存在本机 Angelica SQLite 数据库中。
- 使用 Agent 时，提问以及完成任务所需的工具结果会发送给 DSH 当前配置的模型服务，请根据模型服务的隐私策略决定是否使用。
- 插件 API 面向本机使用，不应将 DSH 端口暴露到公开网络。
- 后台自动同步默认建议关闭；手动同步前请确认数据来源和路径。
- 请定期备份数据库，不要直接编辑正在使用的数据库文件。
- 发布或分享源码前，请检查并排除数据库、凭据、令牌、真实健康数据、测试 profile 和本机备份。

## 设计参考、致谢与许可

Angelica 的多 Agent 架构受 Google Research、Google DeepMind 等机构作者发表的 **《The anatomy of a personal health agent》** 启发，参考其数据科学、健康领域专家、健康教练三类专业角色，以及由协调器分派任务并整合结果的设计思路。Angelica 围绕本地 DSH 环境、个人健康数据与 HiMe 接入链路进行了独立实现。

论文引用：Heydari, A. A., Gu, K., Srinivas, V., et al. *The anatomy of a personal health agent*. **Nature** (2026). [https://doi.org/10.1038/s41586-026-11161-8](https://doi.org/10.1038/s41586-026-11161-8)。

感谢论文作者公开这一设计框架。该参考不代表 Google、论文作者或出版方对本插件提供官方背书或技术支持。

感谢 [HiMe](https://github.com/thinkwee/HiMe) 项目、HiMe Organisation 及其贡献者。Angelica 的 Apple Watch 数据接入参考了 HiMe 的 iOS 指标定义与 WatchExporter 实现，并通过读取 `watch.db` 快照中的 `health_samples_eav` 表完成增量同步、单位换算和本地存储。

Angelica 会复制数据库及必要的 WAL／SHM 文件后再读取，避免直接操作 WatchExporter 正在使用的数据库；同步过程不会修改 HiMe 的原始健康数据。

HiMe 使用 [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)。分发包含 HiMe 代码或衍生内容的版本时，请遵守其非商业使用及声明要求。

Angelica 整体采用 [PolyForm Noncommercial License 1.0.0](LICENSE)，仅限非商业用途。本项目属于源码可见（source-available）软件，并非 OSI 定义的开源软件；完整条款和版权声明显示于 [LICENSE](LICENSE)。

> Required Notice: Copyright 2026 HiMe Organisation (https://github.com/thinkwee/HiMe)

Angelica 与 HiMe 是相互独立的项目；本致谢不代表 HiMe 对本插件提供官方背书或技术支持。

## 当前边界

- 本插件不是医疗器械，不能替代医生诊断、治疗或急救。
- 当前仅提供单档案工作区，多档案隔离与切换尚未开放。
- 环境数据和正式医疗资料尚未接入。
- 当前没有新的小米数据导入入口，历史导入数据仍可按现有规则读取。
- 周报需要手动或通过 Agent 生成，没有定时自动生成入口。
- 1.0.1 已验收周报解读与草案的存储、审批和页面流程，但真实模型生成与保存的完整端到端链路仍需进一步实测。

如出现胸痛、呼吸困难、意识异常、剧烈头痛或严重出血等紧急情况，请立即联系当地急救服务或前往急诊，不要等待 Agent 回复。

## 开发与验证

源码使用 TypeScript，Host 使用 Node.js `node:sqlite`，客户端由 DSH 提供 React 运行环境。建议使用 Node.js 24.21 或兼容版本。

```bash
npm ci
npm test
```

`npm test` 会依次执行类型检查、构建、核心回归、SQLite 备份与恢复一致性检查，以及发布包内容审计。

单独执行：

```bash
npm run typecheck
npm run build
npm run test:package
```

发布包只包含运行产物、bundle 配置、图标、语言文件和本说明，不应包含数据库、凭据、测试数据、依赖目录或验收截图。

---

**DSH-Angelica-phms 1.0.1** · 本地优先 · 数据缺失不补零 · 相关不等于因果 · 写入需审批
