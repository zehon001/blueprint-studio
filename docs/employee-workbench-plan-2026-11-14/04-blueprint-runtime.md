# 把蓝图发布成员工可调用的工具

编辑器已经具备类型化引脚、图校验、子函数、插件节点和实时观测。当前运行由 `RuntimeHost` 中的隐藏 iframe 负责。`BlueprintApp` 读磁盘 IR、解析函数和插件，再在页面内创建解释器，关闭该页面会停止这一实例。当前模板能在浏览器打印 `10`。员工上下文里的蓝图条目包含标题、路径和介绍，未提供后台调用凭据、参数校验或返回值。

## 作者、员工和运营各自得到什么

1. 作者编辑草稿，在「试跑」选择固定输入，看到参数、节点结果、外部动作和验收结果。保存仅保存。支持打开现有事件图和脚本继续调试。
2. 作者发布一份不可变版本。发布面板列输入、输出、影响、示例、依赖、可执行环境。能在工具库查看谁获授权、最后一次成功和失败原因。
3. 员工在自己的工单内调用指定发布版本。服务端借任务所属员工验证授权。员工只传业务输入和一次操作的稳定键。
4. 主管从工单打开本次运行的证据，看见人、工具、产物的关系。工具后来被改名、撤回或发布新版，仍可读旧版本回放。

## 首个工具与数据契约

以仓库 `templates/log-analyzer/assets/sample.log` 为固定输入，10 行中有 1 条 E。现有主图打印条数。新增一个可发布的函数图 `summarizeLog`，明确参数与返回值。先把输入限定为登记过的样例或本工单授权的日志引用，由服务端选择真实路径。解析输出统计，专用产物写入器生成 Markdown，写入该次尝试目录。没有日志、文件无法读取与有效空日志须有不同结果。只读级别指只读业务输入，允许写本工单专属产物。

```json
{
  "toolId": "tool_log_summary",
  "version": 1,
  "entryKind": "function",
  "entryGraph": "summarizeLog",
  "inputSchema": {"type":"object","required":["logRef"],"additionalProperties":false,"properties":{"logRef":{"type":"string"}}},
  "outputSchema": {"type":"object","required":["total","errorCount"],"properties":{"total":{"type":"integer","minimum":0},"errorCount":{"type":"integer","minimum":0}}},
  "effects": ["read:task-input","write:attempt-artifact"],
  "delivery": {"requiredKinds":["markdown"]},
  "limits": {"timeoutMs":60000,"maxSteps":10000,"maxOutputBytes":262144}
}
```

样例图可以直接复用 `convert.androidLogParse` 两次。一次 levelFilter 为空取 count，一次设为 E 取 count，再经函数返回两个命名整数字段。样例中显式读取一次输入、向两个解析节点连同一份文本，外部读取次数可断言为 1。报告写入器从这两个返回值与受权输入引用生成报告，先登记后核验。

发布端为清单生成 `snapshotHash`，覆盖规范化 IR、所引用函数的实际内容、插件清单/执行器版本、输入输出契约和验收规则。函数依赖要递归闭包解析，发布时拒绝缺依赖、未受支持节点和不可执行入口。CLI 即使 manifest 未变，也要记录检测到的二进制版本或摘要，执行时发现漂移则标为环境不匹配。嵌入文件要么一起固定，要么作为输入持有内容摘要。路径 `project/assetPath` 只用于定位草稿。发布记录使用独立 toolId，不会因移动目录而改变身份。

```text
POST /api/tools/:toolId/releases             作者发布，返回 version、snapshotHash
PUT  /api/personnel/:personId/tool-grants   工具、允许版本、能力、启用状态
POST /api/tools/:toolId/runs                工单凭据 + 版本 + inputs + invocationKey → 202 {toolRunId}
GET  /api/tool-runs/:toolRunId              执行态、输出、产物和错误
GET  /api/tool-runs/:toolRunId/events?after= 游标回放，含节点和版本
POST /api/tool-runs/:toolRunId/cancel       请求取消，返回当前状态
```

服务端从凭据导出 personId/taskId/attemptId，校验 active attempt、授权、版本、输入 schema、输入引用归属和有效期。`(attemptId,toolId,version,invocationKey)` 唯一，同键不同规范化输入返回 409，有意再次执行使用新键。启动及状态查询都按调用者/原任务授权过滤。生成 `tools/blueprint-run.mjs` 供 DSH 员工使用，复用团队脚本的投递方式，支持 `list`、`run --tool … --version … --input … --key …`、`status --run …`。默认先返回 ID，可选有截止时间的等待。`AGENTS.md` 注入已授权工具的 schema、示例、凭据引用与失败处置。服务端必须拒绝手写请求访问未授权工具。

## 后台如何结束一次运行

| 现有行为 | 首版实现决策 | 验收点 |
| --- | --- | --- |
| `start()` 自行发送 START，`callGraph()` 要求 running，`isRunning` 直到 stop 才变 false。事件图可能长期监听。 | 在同一解释器增加显式 function invocation 生命周期，初始化而不自动发 START，仅调一次命名函数，等函数 Promise 确定返回或报错后 finally 释放。编辑器继续使用原有事件启动方式。 | 一个资产同时有 event.start 与工具函数，后台调用后仅函数执行一次。返回参数通过 schema。timer、连续监听、浏览器交互节点在首版发布检查时指出具体节点。 |
| 状态槽与 `configurePluginInvoke` 带有模块级状态，解释器构造/停止会清槽。浏览器的独立 iframe 天然隔离。 | 首版每次 toolRun 用独立 Node 子进程执行固定发布物，父进程管理租约、超时、退出和 IPC。父进程提供受限的 readInput、emitArtifact、callPlugin 适配器。后续若做池化，先把状态移到每实例。 | 同时运行两个具有相同 nodeId 的图，暂停或取消一个，另一个的变量、flow.doOnce、runId、插件调用保持独立。孤儿进程可回收。 |
| `resolveExternalFunctions` 默认可由文件/HTTP 读取；动态节点可打印错误后沿 exec 继续。 | 注入快照读取器和显式运行上下文；员工发布物开启严格失败策略。对插件报错返回结构化 `code/retryable/message`，有显式 error 分支则入该分支，无则停止该链并结束失败。 | 未安装 CLI、超时、权限撤销、输入无效都可定位节点。失败时不得生成通过回执或执行仅成功后才允许的下游节点。 |
| `debug.v1` 为允许丢帧的编辑器观察。 | 父进程记录语义事件、attempt、图版本、nodeId、调用序号和父 span。正常节点只留输入/输出摘要，按需查看经脱敏的样例值。运行终态、外部动作和产物在完成回执之前持久化。 | 同资产两次并发运行，选择其一不会看到另一条高亮。断线按 `seq` 补读，可定位明确缺失的调试细节。浏览器关闭、再打开仍能复查。 |
| 事件驱动的长流程和纯函数共用 IR。 | 首版只发布有限、可结束的函数和可审计的外部适配器。作者可把旧主图的计算提取为函数，主图仍可调用它。持续采集后续用独立 job/subscription、明确 stop 条件和采样策略。 | 编辑器可打开老图，发布校验列每个不支持项及改法。运行依赖所选已发布版本。 |

**插件边界。** 清单发现、环境检测、员工授权、实际调用四步分别落状态。首个真实外部接入可复用 `phoneLog.read` 的文件模式，先固定只读样例、版本和解析输出。第二个接入才选择需要设备或有发送副作用的工具。有外部影响的操作必须有 scope、目标标识、预览、截止时间和 provider 回执。执行端使用受支持的命令和参数数组、限定工作目录、最小环境变量、输出大小/超时限制。现有 CLI 桥使用 shell，脚本片段可动态求值，二者不能直接作为后台发布物的通用执行入口。只允许预登记适配器。外部系统支持幂等键则使用，无法确认上次是否已发送时展示「结果待核实」并先核对，避免自动再次发送。

**防止循环派工。** 工单带 lineage `{parentTaskId,parentToolRunId,depth,ancestorPersonIds,ancestorToolIds}`。首版员工工具禁止调用 `personnel.dispatch` 和创建 Agent 会话类节点。后续开启团队编排时，限制深度建议 3、每个父任务最多 8 个子项，并阻止人员祖先重复和同一工具祖先循环。已有解释器函数深度限制只保护图内递归，跨进程派工需单独校验。

**回放格式。** 原始事件保存 `{toolRunId,attemptId,seq,ts,type,nodeId,graph,spanId,parentSpanId,inputSummary,outputSummary,errorCode,artifactIds}`。输出面积大时只存摘要+引用。画布从发布快照还原拓扑，以执行序号而非当前编辑状态着色。事件索引 `(toolRunId,seq)` 唯一。业务终态和回执不采样，循环的低层 pinValue 可设上限并显示省略数量。分类色表示节点功能，描边、图标和时间标签表示本次执行状态。示例「解析日志 · 已完成 · 10 行」「写入报告 · 失败 · 无可写产物目录」。

**发布和撤回。** 草稿允许任意保存。发布界面展示上版差异和样例运行，并将运行摘要固定到版本。员工授权首版固定版本，升级显式变更，新工单采用新版。撤回后阻止新启动，运行中按策略结束或显式中止，历史报告可继续打开。停用某插件时提示关联的已发布工具、员工和当前工作。发布工具的服务端校验不能只依赖按钮 disabled。

现有切入点见 [解释器接口](../../src/runtime/interpreter/types.ts)、[函数解析](../../src/runtime/functions.ts)、[动态节点](../../src/nodes/dynamic.ts)、[插件执行器](../../server/plugins/executor.ts)、[运行时入口](../../src/runtime/BlueprintApp.tsx)和[工具目录](../../server/blueprints.ts)。
