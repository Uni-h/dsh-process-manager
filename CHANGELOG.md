# Changelog

## 1.0.2

- 修复 npm 包内 `client.js` 的模块 id 仍是旧的 `@local/dsh-process-manager`：安装后客户端半边加载失败，右侧栏「进程与启动项」面板和侧栏底部按钮不会出现。
- `scripts/verify-pack.mjs` 增加校验：`client.js` 的 loader id 与 `cordis.patch.yml` 的 `name` 必须等于包名。

## 1.0.1

- README 增加安装说明与右侧栏面板截图。

## 1.0.0

- 首次公开发布：DeepSeek Harness 右侧栏「进程与启动项」面板。
- 按应用分组的进程列表：发布者、路径、签名、托管服务、父进程链、关联启动项。
- 注册表 Run、启动文件夹、登录/开机计划任务、自动服务的查看与启停。
- 结束进程、修改启动项都必须由用户在面板里确认。
- 需要时通过 Windows UAC 申请管理员权限并重试。
- 快照写入工作区 `process-reports/`。
