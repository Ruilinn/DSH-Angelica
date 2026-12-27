# DSH-Angelica-phms v1.0.1

## 修复

- 新安装不再使用作者开发机上的 `G:/Intelligent Personal Health Management System` 默认路径。
- Windows 默认数据目录改为 `%LOCALAPPDATA%\Angelica`；macOS 使用 `~/Library/Application Support/Angelica`；其他系统使用 `${XDG_DATA_HOME:-~/.local/share}/angelica`。
- Docker CLI 默认从 PATH 查找 `docker`，不再写死为作者电脑上的 `G:/Docker/resources/bin/docker.exe`。
- Watch 数据库默认路径改为 `~/.hime/data/watch/watch.db`，仍可按实际部署覆盖。

## 旧数据兼容

如果检测到旧版默认数据库，并且新的用户数据目录中尚无 `angelica.db`，插件会继续使用旧目录，已有健康记录不会因为升级而看似消失。显式配置的 `dataDir` 和数据库路径保持不变。

## 验证

完整类型检查、构建、核心回归、SQLite 备份恢复、默认路径兼容测试及安装包内容审计均已通过。安装包共 44 个文件，包含许可证，不含数据库、凭据、测试数据或截图。

## 安装包校验

```text
SHA-256: 2b5136f919e24d9e80946a7175a0cd258df1405af29d787831c70d1b76ab7d0b
```
