# Agent 实施任务单

Studio 根目录为 `/Users/azusako/Project/Common/blueprint-studio`。Lite 根目录为 `/Users/azusako/Project/AITools/aurabot-lite`。卡片内路径相对各自根。`新增` 标记未来文件，其他路径为本次评估时已存在的入口。提交粒度为一张卡一个可验证改动。多人接力时从上一卡的实际成果继续，先检查分支和未提交修改。

| 交付点 | 完成时能演示什么 | 依赖 |
| --- | --- | --- |
| 基线 | 在隔离目录重现失败、去重与保存行为，并修复会误导下游的状态 | A00 → A01、A02 |
| 私聊试点 | 普通私聊或 Bot 控制台交办，工作台可查，有正确回执，断线能补 | A03 → A04 → A05 → A06，接 A01 结果 |
| 可执行工具 | DSH 员工用一个真实只读样例工具交付，关编辑器仍工作，可回看 | A07 → A08 → A09，接 A02、A03 |
| 界面 | 工作台、员工、蓝图有一致的正常/空/失败状态，小屏仍能获取交付 | U01 → U02/U03，先固定样例再接接口 |
| 可验证改进 | 退回、修正、复测、发布、回滚都能追到同一工单 | Q01 → Q02，再完成 R01 |

**交付规模。** 第一段可以交给一个熟悉项目的 Agent 连续做 A00、A01、A02。工单与私聊涉及两个进程和两个仓库，采用可回滚的存储迁移与双方固定契约做集成。界面卡先吃和后端相同的固定数据，再接受权查询。性能、真实模型等待时间、模型成功率均取试点测量值。

**第一轮取舍。** A01、A02、A03 的最小读模型、U01/U02 的横切首屏及 A04–A06 先交付。只做一个绑定员工、一个模板工单。可暂由受控假 DSH 完成工单验证半程。真正的后台工具和学习能力分别以 A09、Q02 完成为准。只有 R01 的真实链路通过后才称试点可用。

## A00 · 锁定工作树和样例

- **前置/位置**　无。Studio 的 `templates/log-analyzer`、`tests/e2e`、`server/personnel-handler.test.ts`。新增 `tests/fixtures/work`，保存三人员、两待办、一失败和样例日志引用。
- **实施**　记录基准 commit 与当前差异，确认未跟踪的蓝图目录和 vendor 是否随实际交付提供。生成可重置临时根，构造 fake DSH 和 fake Lite 投递，不读取用户员工目录、真实账号和真实插件 token。建立测试分组 `work:contract` 与 `work:e2e`。必需服务不可达让这两组失败。
- **完成**　空目录一条命令可建样例并删除。人工模板打印 10。在失败终态上读取原派单，记录 `outputs.ok` 旧值，留作 A01 回归测试。基线信息按 07 记录。**退路**　只删除本轮创建的临时根。

## A01 · 纠正派发、队列与交付语义

- **前置/位置**　A00。Studio `server/personnel-handler.ts`、`server/personnel.ts`、`server/person-board.ts`、`plugins-registry/personnel.json`、`src/nodes/dynamic.ts`、`src/shared/personnel.ts`。
- **实施**　为派发新增输出 `taskId/status/accepted/succeeded`，保留旧引脚 ID。status 用 string、accepted 用 bool，succeeded 用可空值（现有 IR 可用 any 表示 null/布尔），避免把待定表达成失败。更新等待与复用两条返回路径。`wait=false` 返回受理成功、succeeded 未知。`wait=true` 或终态复用时，`ok` 与业务成功一致，失败/停止为 false。外层 HTTP ok 表示调用已处理，I/O 故障单独返回错误。新增图使用严格失败传播，旧图对失败后仍走 exec 的行为标为兼容并提示显式分支。队列汇总分别计失败和停止，混合结果显示「部分交付」。引入最小验收函数，检查必需 sidecar 与产物，填充分开的 verification 字段。已有图和空历史字段给可读降级。
- **完成**　新建/复用 × 等待/只入队覆盖；失败不走成功专属下游，取消等待不等于取消员工工单；completed 缺必需交付不能转绿。成功、失败、混合、单任务停止各有断言。**退路**　老图可使用版本化输出/exec 策略；已核验结果和暂停的外部动作不倒写。

## A02 · 消除意外重跑

- **前置/位置**　A00。Studio `src/panels/runtime/RuntimeHost.tsx`、`src/shell/settings/store.ts`、`src/shell/runtime-launch.ts`、`src/blueprint/interaction/BlueprintEditorPanel.tsx`。
- **实施**　普通保存只保存。把「保存后试跑」改为显式的纯样例模式，按当前资产而非全局 saveSeq 触发。旧 localStorage 的 autoRerun=true 迁移为提示，写操作图不能自动跑。运行有未保存修改时显示「先保存并试跑 / 运行上次保存版」和对应版本。F5 与按钮走同一个入口。
- **完成**　先打开含模拟派单的图，按三次保存，模拟执行计数不变，保存其他资产同样不变。一次显式运行只产生一个 runId。**退路**　关闭纯样例自动试跑，显式运行和普通保存各自工作。

## A03 · 工单存储、事件与恢复

- **前置/位置**　A00、A01。新增 Studio `server/work/{store,board-adapter,reconcile,routes}.ts`、`src/shared/work.ts`，接入 `server/index.ts`、`server/personnel.ts`、`server/person-board.ts`。
- **实施**　按 03 建 `work_requests/attempts/work_events/work_outbox/task_view` 和唯一索引。给现有写板函数传固定 taskId。每个操作有操作 ID、每次尝试有快照。按员工串行补写与对账。重试前把旧 sidecar、产物摘要和状态存为只读尝试，再允许原看板 ID 重新排队。启动对账替换人员 GET 中的取消/写状态。记录 DSH 心跳、queueId、租约所有者和租约到期；不明外部结果等待核对。给既有任务建 legacy 只读索引，保留原 ID/目录/兼容迁移，历史缺的字段标未知。列表分页仅读摘要，单任务等待用事件+截止时间。按 canonical 工作区路径登记占用者，阻止两人写同一工作区。拆出迁移计划与确认后的执行，展示移动文件、冲突、备份及恢复点。
- **完成**　同键并发、落库未写板、已写板未 ack、服务重启、DSH 活着或不可达均按 07 验证；20 次 GET 不写文件或取消会话；连续导入两次不增加任务。**退路**　暂停新入口，排空已受理项，导出未完成操作，旧五目录仍可由现有页面读。

## A04 · 在 Lite 建立私聊绑定和服务身份

- **前置/位置**　A03 契约。Lite `src/db.mjs`、`server.mjs`、`src/config.mjs`、`public/admin.html`、`public/js/admin.js`。Studio 新增 `server/work/lite-client.ts`。
- **实施**　增量迁移 sqlite，不替换账号/助手表；新表按 bot/private/account 和员工各自唯一。绑定选择器通过服务端取 Studio 的员工摘要，显示重名、禁用、已绑定、未连接。保存带 expectedRevision。实现 03 的 resolve 和绑定读取，令牌按方向与角色分开。Lite 的启动日志及 aurabot.connect 审计现在会记录 OneBot token，改为安全摘要，测试日志/前端响应中无服务凭据。禁用、删除助手/账号、换绑时写新版本，并隔离已排队的旧回执。盘点 Lite 原配置和虚拟工作区的字段来源，绑定后仅 Studio 决定执行能力。
- **完成**　账号 A 与 B 同名不同 id，A 只得到 A 的员工。并发抢同一绑定只成功一次。旧账号登录、旧助手工具和普通聊天可继续。令牌无效、引用他人消息以及过期绑定均有明确错误。**退路**　按绑定停用，新表和历史留存。

## A05 · 支持用户交办和 Bot 主动交办

- **前置/位置**　A03、A04。Lite 新增 `aurabot-modules/studio-personnel/{index.mjs,module.json}`、安装脚本和隔离测试。修改 `public/conversations.html`、`public/js/conversations.js`、`server.mjs`。Studio `server/work/routes.ts`。
- **实施**　按 03 的接口通过消息钩子识别明确意图，取可信 messageId 和聊天身份。把模糊自然语言转成草案，同一 draft 只执行一次。「查进度」「补充」「停止」都用指定原工单和 attempt 校验。为 Bot 控制台增加独立交办按钮，持久化 directiveId 与出站操作。普通回复、结果回传、群/系统事件不触发派单。检查 Aurabot 模块总开关、静默/试运行策略；无人受理时 Lite 显示待受理。为绑定员工的稳定性工具选一个执行拥有者，避免原 stability-observer 与新工作流同时执行。
- **完成**　A/B 快速各发两条不同消息，任务准确对应。相同消息重放 10 次只有一单。操作台普通回复 0 单、明确交办 1 单。逐项跑查进度、补充和停止；模拟模式 0 个真实任务。**退路**　关闭模块和控制台交办开关，普通聊天继续，已接工单由 Studio 处理。

## A06 · 回执、离线重投与可恢复停止

- **前置/位置**　A01、A03–A05。Lite `src/onebot.mjs`、`src/db.mjs`、`server.mjs`、`public/js/app.js`，Studio 新增 `server/work/receipts.ts`。
- **实施**　终态事务同时写 outbox，每种回执用唯一 receiptId。Lite 回执与 messages 同事务，按绑定寻址，关联工单，更新浏览器 WS。失败退避并显示重投/搁置状态。完善离线分页和过期提示。明确区分单任务、整队、工具运行的取消。单任务停止无法确认时挂起，不以取消主会话兜底误停兄弟任务。
- **完成**　Lite 写入后连接中断再重投，一条聊天消息；换绑后旧回执不发到新对话。离线 51 条和超龄分别可见。模型回复结束、产物迟到和人工停止都不会产生提前成功。**退路**　关闭投递 worker，保留持久回执列表，可按范围恢复。

## A07 · 发布有契约的工具

- **前置/位置**　A02、A03。Studio `server/blueprints.ts`、`src/shared/blueprints.ts`、`src/panels/blueprints/BlueprintToolsTab.tsx`、`src/runtime/functions.ts`，新增 `server/tools/releases.ts` 与日志样例函数图。
- **实施**　引入 toolId、固定版本、函数入口、schema、effects、limits、依赖闭包与快照。目录里的草稿标「尚未发布」。旧员工勾选记录保留为草稿关联，由管理者选首个发布版，不自动授予执行。发布端校验 broken/移动/缺依赖/不支持节点，明确提示图名与节点。用 L01、L02 和 L03 建发布测试。
- **完成**　同版本不可改，旧发布在函数重命名后可回读。输入不符合 schema 拒绝启动。损坏蓝图可修复但不会被发布。**退路**　撤回版本，旧草稿和已有配置可编辑。

## A08 · 后台运行与员工授权

- **前置/位置**　A07。新增 Studio `server/tools/{runner,worker,grants,invocations}.ts`，改 `src/runtime/interpreter/{types,interpreter}.ts`、`src/nodes/dynamic.ts`、`server/plugins/executor.ts` 和员工上下文生成器。
- **实施**　按 04 完成 function 模式、每运行独立进程、受限 IPC、真实路径验证、超时、取消、schema 与产物写入。生成员工工具脚本，参数传输入引用，凭据限定尝试；相同 invocationKey 查重。发布模式拒绝未知外部动作和片段，设备/飞书适配器另做授权。先按日志图完成全程，再接第一个已有只读插件适配器。
- **完成**　关闭浏览器后从员工脚本跑 L01 得到 10/1 与报告；同 nodeId 并发两次互不污染，取消其一不影响另一实例；无授权和失效范围被拒绝；不同输入重用同键返回冲突。**退路**　停用员工工具授权，编辑器本地试跑仍可用。

## A09 · 工具运行回放与团队关联

- **前置/位置**　A08。Studio `src/runtime/debug-probe.ts`、`src/shell/debug/*`、`src/blueprint/interaction/BlueprintEditorPanel.tsx`、`server/personnel.ts` 的团队派发，新增 `server/work/trace.ts`。
- **实施**　运行语义事件按 runId/seq/spans 固化，调试引脚单独限量采样。把成员派发关联 parentAttemptId；按计划项去重。循环/超深拒绝时向父单返回错误。详情页基于版本快照定位节点，显示子任务部分成功。父单只登记被允许交付的成员产物引用。
- **完成**　两个并发实例同图不串高亮；重开历史图仍可定位原节点；一成一败可读部分产物但父单未全通过。**退路**　关闭历史回放入口，已有记录与在线调试可用。

## U01 · 工作台外壳与视觉组件

- **前置/位置**　A00 的固定样例即可开始。Studio `src/shell/project-manager/{App,main}.tsx`、`src/shell/dock/DockShell.tsx`、`src/shell/sidebar/*`、`src/shell/theme/{theme.css,tokens.ts}`、`src/shell/ui/*`。
- **实施**　按 02 接 `/#/work` 首屏和 hash 路由，项目管理移至工具区；旧查询参数、拆出窗口继续解析。提取状态标、员工标识、任务行、证据抽屉、连接状态。同步更新项目模板、检视器和控制台中的旧 UI 预制体文案，以及 README 的运行宿主说明。新视觉用主题 token，共享暗色，不复制人员整份 CSS。拆路由包延迟加载编辑器、CodeMirror 和重型控件，记录产物大小。
- **完成**　无项目可查看员工、任务；深链刷新/后退正常；首页有空/进行中/待处理三类样例。初次打开工作台的 network 不加载编辑器 5MB 主包，记录新的 gzip 数。**退路**　入口开关恢复项目管理器，工单链接仍可从旧人员页进入。

## U02 · 人员状态、交付与成长页

- **前置/位置**　U01；真实数据接 A03/A06，成长接 Q02。Studio `src/panels/personnel/{PersonnelPage,PersonList,PersonEditor,OverviewTab,SettingsTabs,PersonaTabs,TeamMembersTab}.tsx`、`board-sync.ts`、`personnel.css`。
- **实施**　首屏只保留人物、当前工作、一个主动作及需要人处理的事项。把大盘数字和路径从页头拿走。按 02 的三页签合并配置。列表摘要/详情/编辑草稿分开。远端事件只更新工作投影，复用现有草稿保护。产物列表支持安全预览和受权下载。没有步骤报告时展示证据时间，避免虚构进度。
- **完成**　四种宽度、键盘、断线、两员工切换、未保存规范时收事件等场景通过。一次失败两次操作内能到证据。报告类型、必需项、重试历史、停止范围可辨。**退路**　保留旧概览入口直到数据校对完成。

## U03 · 给蓝图留出画布

- **前置/位置**　U01、A02；回放接 A09。Studio `src/shell/dock/{defaultPanels,DockShell}.tsx`、`src/blueprint/{interaction,view,my-blueprint,details}`、`src/panels/console`、`src/shell/status-store.ts`。同时更新布局恢复与视口的测试夹具。
- **实施**　默认开主图、缩窄应用导航，折叠空分类与空控制台，无选中时收检视器，小图隐藏小地图。切换编辑/试跑/回放；异常时定位出错步骤，选定运行显示版本、输入和结果。布局升级用新版本或「采用新布局」选项，旧自定义不强行覆盖。修正文案及跟随页面的状态栏。
- **完成**　按 02 量画布像素；试跑 L01 控制台仍输出预期；拖线、框选、撤销、F5、保存、拆出合回和已有自定义布局各走一次。点击历史节点能看当时结果。**退路**　切回旧布局预设，保留用户原持久化布局。

## Q01 · 交付校验器与反馈

- **前置/位置**　A01、A03、A08。新增 Studio `server/quality/{verify,artifacts,feedback}.ts`，接类型交付配置、人员报表路由、Lite 工单反馈入口。
- **实施**　按 05 实装 schema、数值范围、Markdown 必需段落、真实路径和 hash 检查。保存 ruleId/expected/actual/evidence。退回时写关联 incident 和新尝试，保留原证据。产物预览在服务端按绑定鉴权，生成的 Markdown 渲染沿用净化。加入 L01–L07 固定数据。
- **完成**　L01–L07 自动验收。缺证据、无权限、模型自报完成、部分成员失败均不能转为通过。可在聊天退回并定位工作台证据。**退路**　切回前一版规则，从验证记录可重建判定来源，不删产物。

## Q02 · 经验修订、复测与效果

- **前置/位置**　Q01。新增 Studio `server/quality/{lessons,evaluate,metrics}.ts`，接 `agentsMarkdown`、人员「成长」和工具发布。
- **实施**　从 incident 建候选经验、适用范围、反例和改动位置，保存基准版本；离线重放相同样例，生成旧新差异。人工或已授权负责人启用、撤回，记录下一次尝试实际消费的经验。按 05 的分母统计，样本少只显示计数。涉及平台故障与员工错误分开。
- **完成**　能演示「一次退回 → 旧版复现 → 新版修复且反例通过 → 下一尝试采用 → 回退后恢复旧版」。真实效果区与离线样例区有清晰来源。**退路**　停用有问题的经验/工具版本，维持既有角色卡。

## R01 · 单私聊试点与发布

- **前置/位置**　A06、A09、U02、U03、Q02。Studio/Lite 服务配置、测试根和数据备份。见 07。
- **实施**　为试点账号开绑定开关，先在隔离环境用两组私聊跑全部故障路径。真实环境用一个已配置的专用员工、无外部发送的只读样例交办一次，留下一组经脱敏的 traceId、版本、交付与聊天回执。然后做换绑、关闭窗口及重启演练。冻结流程稳定后才扩大范围。
- **完成**　验收矩阵有实际结果，未测项标清。样例无串聊/重复派单/假成功，回滚能恢复聊天并保留工单。真实交办确认收件人、结果数值和产物都正确。**退路**　按 07 的顺序停新单、清点在途、暂停授权并对账。

## 可直接发给实施 Agent 的指令

```text
在 Blueprint Studio 仓库打开 docs/employee-workbench-plan-2026-11-14/README.md。
领取 06-agent-backlog.md 中的【卡号】，逐条检查前置卡的实际产物。
先照 07 创建隔离数据根。只在该卡列出的两个仓库内做所需修改，保留现有工作树改动。
按 02–05 对应契约实施。新增 API 和存储字段落到实际共享类型、路由和调用方。
执行该卡的完成条件及被影响的既有测试，记录命令、结果、失败样例和回退方法。
交接报告给出改动文件、行为差异、实测证据、尚未验证的外部条件和下一张已就绪的卡。
```
