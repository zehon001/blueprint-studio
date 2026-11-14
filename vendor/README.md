# Vendor 第三方源码

## dsh-plugin-orchestrator

- 版本：`0.2.0`（见 `dsh-plugin-orchestrator/package.json`）
- 许可证：MIT（见 `dsh-plugin-orchestrator/LICENSE`）
- 迁移来源：`~/Project/Common/harness-workspace/dsh-plugin-orchestrator`
- 用途：Blueprint Studio 的 Agent 会话插件，通过独立回环 HTTP 服务
  （默认 `127.0.0.1:49301`）提供工作区 / 会话编排与 SSE 通知

安装到 DSH 桌面 profile：

```bash
./vendor/dsh-plugin-orchestrator/scripts/install-desktop.sh
```

修改插件源码后需重新执行上述脚本并重启 DSH（pnpm 的 `file:` 依赖按内容缓存，
脚本会先删除旧副本再安装）。
