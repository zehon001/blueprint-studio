# 当前产品实际能做什么

以 2026-11-14 当前工作树、浏览器实走和本地测试为依据。下表的「实走」是本次在隔离环境操作过，「源码」是核对当前实现，「条件」指功能依赖本机安装、设备、配置或候选数据。本次使用合成人员和模板。DSH 真实模型、真实账号、手机、外部消息投递均留给试点环境验证。

## 功能盘点

| 功能域 | 当前行为与价值 | 对员工工作流的判断及处置 |
| --- | --- | --- |
| 启动、项目与模板（实走） | 首页列最近项目和磁盘项目，可创建空项目或日志分析器、导入本地目录、清理最近记录或删除磁盘项目。项目有引擎主版本门禁。 | 开项目是工具作者的首要动作。运营人员只看员工也要绕过项目管理器。将项目管理放入「工具库 → 项目」，旧编辑器 URL 继续直达。模板文案仍称「UI 脚手架」「日志列表 UI」，实际生成主蓝图和样例日志。 |
| 应用外壳、首页与状态栏（实走） | 编辑器有首页、蓝图、人员三项，选中项和展开状态记在本机。首页内容容器为空。人员跨项目共享。全局状态栏在人员页也显示资产和节点数。 | 做独立可进入的工作台。用 URL 表示当前员工、工单和运行，刷新/后退能回到原处。分别显示本地服务、DSH、聊天桥的可用状态。 |
| 编辑器布局与快捷操作（实走/源码） | Dock 可分栏、拖放面板、拆出合回、恢复布局。命令面板、可改键位、多域撤销重做、资产保存分发已有实现。默认布局上方 68%、下方 32%，右侧约占上方 1/4。 | 为作者保留专业操作。给默认布局提供「编辑」「追踪」和恢复入口。用布局版本迁移，保护已有自定义布局。命令搜索按当前上下文过滤。 |
| 图编辑与结构（实走/源码） | 图签、My Blueprint、节点搜索、从引脚拖出候选、复制粘贴、框选、注释组、变量与类型编辑、函数签名、细节与校验。支持区分控制流和数据流、显示端口类型。 | 这是值得保留的 UE5 借鉴。首屏应能读清节点和主路径。把零项分类折叠，检视器只解释当前选中对象，校验错误能跳回节点。 |
| 节点与 IR（源码） | 当前静态注册表共有 **74** 个节点，分为流程 9、事件 5、变量 2、数学 18、字符串 11、容器 13、转换 8、系统 6、结构体 2。子图调用、函数出入口和插件扩展另计。 | 足够表达常见自动化。缺少的是员工可调用的输入、交付、错误和版本边界。优先发布一个工具，随后按实际工单增补节点。 |
| 函数、资产与引用（源码） | 可编辑 `.fn.json`、本图函数、项目或全局函数库、结构体及动态引脚。文件面板含虚拟 assets 与 internal-library。项目文件支持创建、移动、重命名、导入、快照/恢复、SSE 监听。库服务支持读写、历史、打包导入导出，当前库种类为 functions。 | 项目文件是作者素材，全局库是复用函数，已发布工具是可交付能力。界面明确三种对象，重命名或替换依赖不可悄悄改变历史运行。 |
| 脚本编辑与片段（源码/测试） | CodeMirror 编辑 TS/Python 文本。TS 受控子集支持解析、生成、诊断、草稿互锁、脚本/图切换及往返测试。Python 蓝图入口显示待实现提示。片段能运行动态代码。 | 帮助熟练作者提速。将「文本可编辑」「可转图」「可作为员工工具」分开标识。后台首版排除未经授权的动态片段，旧资产继续可编辑。 |
| 运行与调试（实走/源码） | F5 或运行按钮加载当前资产，隐藏 iframe 的 React 页面调用 `createRuntime`。模板读文件、解析、计数，控制台实测输出 10。可观察执行节点、连线、引脚值，WS 探针按 150ms/500 项聚合，可静音、断线重连。事件队列与子图栈已有实现。 | 调试体验有基础。当前观察会丢帧、按项目/资产订阅，页面卸载会停止本地解释器。工作记录需要独立的运行 ID、持久事件和终态。已提交的人员任务另有生命周期。 |
| 插件管理与外部工具（源码/条件） | 插件清单按项目 > 服务端静态 > 内置合并。面板展示来源、检测、安装/更新与输出，动态注册节点。仓内 4 份清单共 9 个节点。`phone-log` 支持设备/文件及日志推送，`feishu-cli` 封装 CLI，`agent` 管会话，`personnel` 派单/收事件。 | 区分「发现清单、环境可用、员工被授权、本次执行成功」。飞书命令存在于清单不等于设备上已安装可用 CLI。工具版本固定后才允许员工使用带副作用的插件。 |
| DSH 连接（源码/条件） | gateway、DSH 适配器、会话归档台账和 vendored 编排器提供会话创建/复用、发消息、等待、结果、取消、归档、SSE。当前适配器从编排器 `GET /capabilities` 获取能力目录。Codex/Claude 平台在类型中预留。 | 保留为执行层。会话可复用或归档，不能用 sessionId 充当员工或工单身份。显示最近一次实际连通时间、模型快照及恢复结果。 |
| 人员档案（实走/源码） | 人员列表、搜索、分组、类型、头像、名称、角色卡多选一、规范编辑、分节/整段及 AI 润色、模型/权限、工作区/会话配置。人员顶层已有概览、人设、团队、工具、设置五组。 | 保留人物辨识、配置和执行时锁定。首页改为在办事项，配置移至二级。运行锁定配置时给出原因，允许先保存下次生效的版本草稿。 |
| 工作区与记忆（源码/条件） | 工作区包含 `AGENTS.md`、`STATE.md`、`memory/` 和五目录看板。构建可把默认区内容迁到配置的外部路径。记忆整理会调用模型、归档旧文件并写新的 MEMORY.md，清理/重置可删除内容。 | 区分续接记录、可审计经验、角色规则。迁移、重置、清空应显示涉及的目录、文件数、冲突、备份和恢复入口，尤其要防止两位员工同时占用同一可写目录。 |
| 工单、队列与交付（实走/源码） | 发布只入 pending，再执行队列。DSH 主会话按协议移动文件和写 sidecar。支持并行数 1–8、队列进度、增删/调整待办、重试失败/停止任务、停止队列或请求停止单任务。类型可配置交付目录、种类、必需标志。页面能看任务结果和登记的 Markdown 报表。 | 队列结束、任务移动、交付通过应分别记录。单任务停止是给主会话发指令，当前发送失败有取消主会话的退路，需要防止误停同批其他工单。首次重试前保存原尝试和交付证据。 |
| 团队协作（源码/测试） | 成员名单和角色摘要会写入上下文。`tools/team-dispatch.mjs` 可派发给已配置成员，汇总成员完成、部分成功或失败及产物路径。主会话按约定单写看板。 | 这是实能力。加父子工单索引、成员派单幂等、环路和深度检查。工作台只向发起人显示父工单允许披露的结果，内部绝对路径不进聊天。 |
| 蓝图联动与工具目录（实走/源码） | `personnel.dispatch` 可建任务、启动队列、等待、同一次运行内去重。`personnel.taskEvent` 接收状态。目录扫描项目 `.bp.json`，保存共享标题、介绍和标签。员工可添加当前项目候选、启停工具，配置写进员工上下文。 | 蓝图指挥员工已经可用。反方向还缺受权调用端点、输入/输出、发布快照和后台运行。介绍按资产共享，员工授权是员工自己的。编辑共享介绍应明确影响范围。 |
| 实时性、服务与可维护性（源码/测试） | 人员页收 WS，有运行中队列时约每 1.6 秒补拉。服务端约每秒扫描看板，派单等待约每 0.5 秒读人员详情。服务兼有 REST、SSE、WS、静态托管和历史。`server/personnel.ts` 3360 行，`personnel.css` 3378 行。 | 列表摘要、单工单状态、详情应分开读。使用有游标事件配合断线快照，文件扫描作补偿。逐任务抽出验收/调度接口，保留现有 HTTP 门面，避免把拆文件本身当成交付。 |
| Lite 与 Aurabot（源码） | Lite 有登录、账号/助手唯一绑定、单账号私聊、Bot 会话控制台、聊天历史、上传和管理。OneBot v11 转发入站和回复，SQLite 保存消息。Aurabot 有私聊消息钩子、按聊天提供工具和上下文。本地已有虚拟工作区、稳定性观测模块。 | 可复用消息和账号体系。Bot 手动在控制台发的话走 `bot_to_user`，目前不会创建人员任务。需要明确「交办」动作及 Studio 工单映射，避免普通回复循环派单。 |

## 蓝图和插件节点的覆盖面

以下名称来自 `builtinSpecs` 的运行时导出与四份仓内清单。按组列出后缀，读法如 `flow.branch`。新设计可以沿用这些节点的类型、ID 和现有工程连线。

| 前缀 | 已注册的节点 |
| --- | --- |
| `flow` | branch、sequence、forLoop、whileLoop、gate、flipFlop、doOnce、delay、multiGate |
| `event` | start、custom、send、listen、timer |
| `var` | get、set |
| `math` | add、sub、mul、div、mod、compare、and、or、not、random、randomFloat、floor、ceil、round、clamp、min、max、abs |
| `string` | concat、format、split、replace、contains、length、trim、upper、lower、regexMatch、regexExtract |
| `array` 与 `map` | array 的 make、length、get、set、push、forEach、filter、pluck、sort；map 的 get、set、has、keys |
| `convert` | toNumber、toString、toBool、parseInt、jsonParse、jsonStringify、timeFormat、androidLogParse |
| `system` | print、notify、clipboardWrite、openUrl、readFile、now。当前运行页面将剪贴板动作记为忽略，打开链接记为日志，应按实际宿主标注。 |
| `struct` | make、break。字段来自资产中的类型定义。 |
| `agent` | createSession、sessionEvent、sendMessage、deleteSession |
| `personnel` | dispatch、taskEvent |
| `phoneLog` 与 `feishuCli` | phoneLog 的 read、onLine；feishuCli 的 send。清单 ID 分别为 phone-log 与 feishu-cli。 |

图内函数调用、入口和返回有额外的解释器语义。函数作用域涵盖当前蓝图、项目函数库和全局函数库。蓝图画布的注释、变量默认值、布局坐标、图签和选择状态各有存储职责，发布 hash 应区分影响执行的改动与仅改变编辑视图的改动。控制台保留有限条镜像输出并支持清空，长期回放需要单独持久化。

## 会直接引起判断错误的问题

| 优先级 | 触发条件与后果 | 判定依据 |
| --- | --- | --- |
| P0 | 失败/停止任务被等待或复用时，HTTP 调用可成功且业务 pin 也为真。通用插件调用失败时默认值仍可沿 exec 继续，下游可能继续制表或发送。 | 已动态复现「复用失败」。等待路径与通用失败策略由源码确认，见 `server/personnel-handler.ts` 的 `invokePersonnelNode` 与 `src/nodes/dynamic.ts` 的 `makePluginNodeRun`。 |
| P0 | 已启动过蓝图，保存成功变更 `saveSeq`，默认自动重跑会换 nonce。`BlueprintApp` 每次新建 runId，跨运行的相同派发被视为新工作。 | `src/panels/runtime/RuntimeHost.tsx`、`src/shell/settings/store.ts`、`src/runtime/BlueprintApp.tsx`。另一个资产的保存同样需要做回归。 |
| P0 | 按协议先移动到 completed，再写结果和产物。轮询可能先观察到终态。类型上的 required 写进提示词，读取 Markdown 时才验路径、大小等，未见统一发布前验收。 | `agentsMarkdown`、`startBoardEventPoller`、`getPersonTaskReport`，以及 `server/person-board.ts` 的 `parseTaskFile`。 |
| P0 | 服务重启后内存 activeRuns/activeQueues 丢失，读取人员状态时会尝试取消旧会话或把运行中任务收束为失败。工作台刷新可能因此触发状态改变。 | `server/personnel.ts` 的 `readRunState/readQueueState`。需要启动时对账和只读查询。 |
| P1 | 会话正常返回后，队列只剩 failed/stopped 也可能标 completed，失败计数另记。旧重试会清结果/错误、保留产物登记，前次文件可能混入新尝试。 | `processQueue` 的 unresolved 判定与 `server/person-board.ts` 的 `retryBoardTask`。给每次尝试独立目录并重新核验。 |
| P1 | 当前调试与上一轮使用同项目和资产，任务来源有运行标识，调试通道却没有持久化每次运行。仅凭「已连接」或闪烁无法定位谁的失败。 | `src/shell/debug/protocol.ts`、`src/runtime/debug-probe.ts`、`src/shell/StatusBar.tsx`。 |
| P1 | 工具授权按 `project/assetPath`，重命名、删除、函数库修改都会影响解析。账号、助手、员工都各有名称，按名称匹配会串工。 | `src/shared/blueprints.ts`、`server/blueprints.ts`、Lite `src/db.mjs`。 |
| P1 | 管理 API 可更改项目文件、插件及工作区。Studio `listen(PORT)` 未限定回环，开发 CORS 白名单不构成客户端授权。Lite 与它的 DSH/聊天令牌有不同用途。 | `server/index.ts`、`server/plugins/executor.ts`、Lite `server.mjs`。给聊天桥单独的服务身份、窄接口和默认回环，名单约束在服务端落实。 |

## 旧文档如何使用

当前 README 前半段能解释人员协议，历史章节仍提到 Web Worker、RDS 存根、UI 预制体和 `src/nodeRegistry.ts` 等旧结构。现分支的三个入口实际是项目管理器、编辑器、运行窗口。函数库只注册 functions。命令栈和快捷键已实现。旧截图、v2/v3 计划宜作设计沿革，功能承诺按入口、注册表、运行和测试核对。已有暗色 token、Lucide、表单及对话框值得沿用。再次换图标或换蓝色，无法收回被空面板占用的空间。[旧视觉计划](../v3/UI-REDESIGN-PLAN.md)

代码入口可从[项目管理器](../../src/shell/project-manager/App.tsx)、[编辑器外壳](../../src/shell/dock/DockShell.tsx)、[人员服务](../../server/personnel.ts)、[蓝图目录](../../server/blueprints.ts)、[解释器](../../src/runtime/interpreter/interpreter.ts)、[节点注册](../../src/nodes/index.ts)、[DSH 适配器](../../server/agents/dsh.ts)和 [Lite OneBot 实现](/Users/azusako/Project/AITools/aurabot-lite/src/onebot.mjs)复核。
