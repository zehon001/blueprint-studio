# 工单、私聊和执行权

本章的 `/api/bridge/v1/**`、`/internal/studio/v1/**`、表名、字段和路由均为拟实施契约。Lite 已有 `/api/messages`、`/api/bot/conversations`、`/api/module/accounts` 和 OneBot 网关。Studio 已有 `/api/personnel/:id/tasks` 与人员队列。两端中间缺少经过身份校验、可重试的交办协议。

## 一次交办经过哪里

```mermaid
sequenceDiagram
    participant L as Lite 私聊与 SQLite
    participant A as Aurabot 指挥模块
    participant S as Studio 工单服务
    participant P as 人员队列与 DSH
    participant T as 后台蓝图工具
    L->>A: OneBot 私聊事件及原始 message_id
    A->>S: 交办或查询，带可信聊天上下文
    S->>L: 校验消息、账号及当前绑定
    S->>S: 留存唯一工单与待入板操作
    S-->>A: 已受理，返回同一个 taskId
    S->>P: 落入现有 TASKBOARD 并启动队列
    P->>T: 用任务凭据运行已授权工具版本
    T-->>S: 工具运行、节点证据与产物
    P-->>S: 员工提交交付
    S->>S: 验收并登记回执
    S->>L: 按原绑定投递带 receiptId 的回执
    L-->>L: 同一事务写消息和去重记录，通知聊天页面
```

同机部署可由 Aurabot 模块连接 Studio 回环地址。Lite 是聊天入口，保持一个 Aurabot 消费 OneBot。Studio 不额外连接为第二个 OneBot 客户端，Lite 会向所有已连接套接字广播同一入站。DSH 聊天会话负责理解和指挥，员工执行会话由 Studio 创建/复用。二者保留各自的身份、工作区、权限和归档策略。

## 数据由谁写

| 对象 | 权威位置及约束 |
| --- | --- |
| 账号、聊天消息、助手与绑定 | Lite SQLite 的 `accounts`、`messages`、`assistants`。复用 `idx_assistants_account`。新增 `studio_bindings(bot_id, chat_kind, account_id, assistant_id, studio_instance, person_id, revision, enabled)`。每个活动 `(bot_id, private, account_id)` 唯一。首版再对 `(studio_instance, person_id)` 做活动唯一约束，消除员工跨私聊回传歧义。换绑保留历史 revision。 |
| 员工及能力 | Studio 的 personId、`.person`、角色卡、规范、模型、工作区、工具授权。Lite 中原有助手配置用于旧模块。已绑定员工的执行规范只在 Studio 编辑，Lite 显示名称投影、绑定状态和入口。旧工作区映射先列差异，再决定是否导入，避免两套程序同时重写 `AGENTS.md`。 |
| 看板与工单 | 存量 `TASKBOARD/{pending,running,completed,failed,stopped}` 仍是员工执行协议。新增 Studio SQLite 记录交办请求、尝试、验收、事件与投递。看板给出员工执行事实。`task_view` 是两类事实生成的可重建读表，禁止 UI 分别写两种状态。 |
| 数据位置 | 建议 `BP_WORK_ROOT` 指向独立服务数据目录并在其中建 `work.sqlite`。使用 Node 22.13+ 的 `node:sqlite` 或该仓选定的等价事务库。数据库归服务进程，可写员工工作区只得到限定工单的调用凭据。Lite 数据库只能经 Lite 服务写。 |
| ID | `taskId` 是逻辑工单，`attemptId` 是一次尝试，`queueId` 是一批任务，`sessionId` 是可替换的 DSH 会话，`toolRunId` 是一次工具调用，`traceId` 串起父工单/成员/工具。OneBot `message_id` 原样作为字符串。Lite 实现生成 `m_…`，不可转整数。 |

## 谁能指挥谁

普通账号在 Lite `POST /api/messages` 保存 `user_to_bot` 消息并转 OneBot。模块取 `msg.kind/chatId/userId/messageId` 加已配置并核对的 botId，要求 `chatId === 'private:' + userId`。Studio 用服务令牌向 Lite 查询**指定消息与绑定**，Lite 核验该消息发送者、接收的 Bot、账号/助手启用状态和 revision。绑定由 Lite 管理，配置时预检 Studio personId，提交时碰到竞争返回冲突。每次写操作重新校验，显示缓存不能授权。绑定模式下，按员工而非 Lite 的旧助手 workspaceRoot 给执行工具授权。已有 `virtual-workspace`、`stability-observer` 增加 binding mode 判断：旧助手继续使用旧工具，已绑定员工的重叠能力只注册一套。Studio 复核 `intent` 和提取出的简报确有该来源，不允许把任意过往闲聊当作一条新指令。草案确认使用该私聊签发的一次性 draftId。`GET /api/module/accounts` 只返回可用助手的资料，当前响应没有 Studio ID，也不是单消息证明。

Bot 操作台已有「回复」和历史浏览。在 `public/conversations.html` / `public/js/conversations.js` 的选中私聊增加「交办给员工」按钮。点击调用 Lite 新路由 `POST /api/bot/conversations/:peerId/work-orders`。服务端复用现有 Bot 身份检查，从路径和受权身份解析 peer，写 `bot_directive` 记录及待转发项，生成 directiveId，再请求 Studio。对原有普通「回复」、管理员代回复、员工结果消息均不触发交办。Bot 操作台这条路径允许 bot 为发起者，和普通用户消息的来源验证分别实现。工作情况只回相应 peer。管理员若要交办，使用同一个明确动作并留下实际 actorId。

Aurabot 1.2.0 的 `api.on('message', …)` 收到的 Message 有 messageId，返回 true 可以接管当前消息。`api.tool(({chat, level, sessionId}) => …)` 默认没有原消息 ID。因此首版从消息钩子接收明确的「交办 …」「查进度 工单号」「停止 工单号」「补充 工单号 …」。用闭包内身份限定查询，无需把 personId 提供给模型。普通闲聊仍走 Aurabot。自然语言阶段让 Bot 借 `api.ask` 将**这一条 msg**解析成白名单意图和结构化草案，模型只给目标、范围、输入、验收项。消息钩子持有不可变的原消息 ID。只有范围不清、身份多义或动作需人工决定时，回具体澄清或带草案号的确认。明确且只读的工作可直接派发。并发发来 A 和 B，两次调用都携带各自原消息或 draftId，不使用「该会话最后一条消息」。`api.config().dryRun`、模块模拟模式和测试环境统一注入无外部写入 transport。

## 最小接口

| 调用方 → 服务 | 目标契约 | 结果与错误 |
| --- | --- | --- |
| 管理端 → Lite | `PUT /api/admin/assistants/:id/studio-binding`，输入 `{personId,studioInstance,expectedRevision}` | 校验员工存在、账号可用及唯一性，写新 revision。重复绑定同一对象返回现绑定，冲突 409。解绑保留历史。 |
| Studio → Lite | `POST /internal/studio/v1/resolve`，输入 `{botId,peerId,origin,originId}` | 私聊发起来源为 `user_message` 或 `bot_directive`。返回 `{bindingId,revision,personId,assistantId,actorId,enabled,sourceText}`。不匹配 403，停用 410。系统后续状态查询只返回指定绑定摘要。 |
| Aurabot 模块或 Lite Bot 面板 → Studio | `POST /api/bridge/v1/work-orders`，输入见下例。模块发 user_message，面板经 Lite 发 bot_directive。两个入口分别配服务身份。 | 首次 202，重复 200，均返回 `{taskId,attemptId,traceId,state,duplicate}`。原始绑定和接收结果持久化。相同键但业务内容不同返回 409，不覆盖已受理工单。 |
| 聊天端 → Studio | `GET /api/bridge/v1/work-orders/:taskId`；`POST …/:taskId/commands`，`{commandId,kind,content?,expectedAttemptId,context}` | 只允许当前绑定的工单。`supplement/cancel/retry` 分开。重复命令重放原结果。已结束任务的补充创建关联修订或重试。停止返回 requested，执行确认后再显示终态。 |
| Studio → Lite | `POST /internal/studio/v1/receipts`，`{receiptId,bindingId,revision,taskId,attemptId,kind,summary,artifactRefs}` | Lite 再校验绑定及图文可见性，从 binding 推导接收账号。首次 201，重复 200 返回原聊天 messageId。HTTP 成功后清 Studio outbox。绑定变化时置 held，显示待人工处理。 |
| Studio 前端 → Studio | `GET /api/work?personId=&state=&cursor=&limit=`、`GET /api/work/:taskId`、`GET /api/work/events?after=` | 列表只读摘要，详情按需加载。SSE 单调游标，重连补发。游标超保留区返回 `resetRequired` 并拉快照。聊天服务身份不能访问运营全表。 |

```json
{
  "source": {"origin":"user_message","originId":"m_demo_a","botId":"demo-bot","peerId":"demo-peer","chatKind":"private"},
  "intent":"dispatch",
  "brief":{"title":"统计样例日志","goal":"给出总行数和 E 级条数","inputRefs":["fixture:sample-log"],"acceptance":["返回统计和 Markdown 报告"]},
  "startMode":"enqueue_and_run"
}
```

示例 ID 是占位符。**服务身份。** Studio → Lite 的 resolve/receipts 复用内部请求签名校验，另设相互独立的 scope。Aurabot 指挥模块和 Lite Bot 面板各有自己的 Studio 客户端注册。模块只持交办与查询权限，部署密钥用服务环境或系统密钥引用。初期先用回环地址。运营 WS 和 API 另作访问控制，不把项目广播作为聊天授权依据。

服务端从受信来源计算唯一键 `(providerInstance,botId,chatKind,peerId,origin,originId,intent)`，序列化有稳定顺序。多次重投同一来源复用原任务。用户重复输入相同文字但新的消息 ID 是新的意图。在同一来源需要多项工作时只建父工单，拆为带 `(parentAttemptId,planRevision,assignmentKey)` 的成员项。改绑后重放旧消息优先查历史请求，既不返回旧任务私密内容，也不派给新员工。

## 跨文件与数据库的一致性

1. 先从 Lite 核验来源，再在本地 SQLite 事务内检查结果中的绑定版本、保留唯一请求键、分配固定 taskId/attemptId、落 `board.add` 操作和 `work.accepted`。确认持久化后才能反馈「已受理」。
2. 单员工串行执行 `board.add`。扩展现有 `addBoardTask` 支持服务分配的 ID，落盘前用 `findBoardTask` 在五个目录查 ID。原子写临时文件后改名。崩溃后同 ID 重放只补缺的动作。任务入队成功后再执行 `queue.ensureStarted`。已有队列则追加任务，对已空闲和启动失败保留待启动条目。
3. `attempts` 记录 pending / running 等执行态，另有 `verification`（未提交、核验中、通过、退回）与 `delivery`（待投、已投、搁置）。每个 `(attemptId,eventType,sourceRevision)` 去重，追加有序 events。仅当 `verification=passed` 才创建成功回执。失败、等待补充和停止用独立回执及文字。
4. 员工上报优先走 `submit`，先提交所需 sidecar 和产物，再登记提交清单。兼容旧协议时监测文件夹与 sidecar 两者，看到 completed 先显示核验中，等待可配置宽限期（首版 10 秒），仍缺必需证据就退回。迟到产物可触发再核验并保留原结果。单纯「文件连续两次稳定」不能证明交付完整。
5. Lite 在同一 SQLite 事务写 `receiptId UNIQUE`、现有 messages 行、关联的 taskId/attemptId。提交后通过现有 `sendToAccount` 推给 peer 和 Bot 操作台。页面按 messageId 合并。网络若在提交后断开，重试返回原消息。回执走普通聊天显示链路，不再投给 OneBot 入站。对已绑定且明确交办的消息，模块等 Studio 持久确认再结束接管。Studio 暂不可达时，先在 Lite 按来源键暂存待转发操作再显示「等待受理」，后台重送。如果 Lite 也不可达，在聊天显示可重试的错误并保留原消息。所有「已受理/阻塞/终态」工单消息由同一个 outbox 生成。钩子接管后不另发第二条确认。
6. Studio 重启时显式对账，清理当前读取 getter 的状态写副作用。先根据 sessionId 查 DSH、核对任务目录和尝试租约，再认领或标为「待核实」。联不上时指数退避并保留最后证据。上一次副作用结果未知时要求查询回执或人工核对，不能自动重做。UI 浏览和 GET 全程只读。
7. 桥接账号默认没有管理权限。真实账号、工作区、令牌与日志分开处理，旧会话不能因切换显示名获得权限。聊天账号可撤销，访问已发布产物仍需校验归属。
8. `work.sqlite` 使用唯一索引、事务、进程单例及 `busy_timeout`。任务凭据只绑定一个员工/尝试，桥接服务令牌分方向和权限；凭据不进蓝图、角色卡、前端或日志。Studio 管理入口默认绑定回环。Lite 若跨机器部署，用有鉴权的内网 TLS 通道且只开放桥接端点。聊天中的产物使用受权的 artifactId 下载，逐次校验 session/peer/binding，不传绝对路径或通用文件 API。

## 存储和状态字段的最小约定

| 服务表 | 主键、唯一项和写入时机 |
| --- | --- |
| Studio `work_requests` | `requestKey UNIQUE, taskId UNIQUE, payloadHash, bindingId, bindingRevision, actorId, traceId`。受理事务首次插入。来源、绑定、显示名的历史快照随单保存。 |
| Studio `attempts` | `attemptId PK, taskId, attemptNo, personId, queueId, sessionId, executionState, verificationState, deliveryState, contextHash, leaseOwner, leaseUntil`，唯一 `(taskId,attemptNo)`。执行、验收和投递分别有合法迁移。 |
| Studio `work_events / work_outbox` | events 用全局递增 seq 作跨员工游标，eventId 唯一。outbox 保存 opId、kind、payloadRef、state、tries、nextAt、leaseUntil，worker 认领和超时释放均通过事务。所有重试沿用 opId。 |
| Studio `task_view` | `taskId PK, latestAttemptId, personId, stage, updatedAt, blockerCode, latestArtifactId`。由看板/事件归并。默认按状态优先级、updatedAt、taskId 分页，避免同秒更新漏行。 |
| Lite `studio_bindings / studio_receipts / studio_directives` | binding 历史按 `(bindingId,revision)` 唯一。回执按 receiptId 唯一且关联一条已有 messages 行。Bot 交办按 `(botId,peerId,clientCommandId)` 唯一，双击和 HTTP 重试复用同一个 directiveId。建议 `clientCommandId` 从面板本地草稿创建时生成。 |

UI 的「待开始 / 工作中 / 待补充 / 核验中 / 待修正 / 已交付 / 失败 / 已停止 / 待核实」为投影。执行开始须有人员认领或 DSH 启动事实。待补充记录具体问题并等待针对该工单的补充。完成提交进入核验中，通过才已交付，规则失败进入待修正。失败/停止的再次执行建新 attempt。清理或限制大量 pin 调试值不能删除工单终态、回执及版本引用。日期显示按用户时区，存储用 UTC 时间或 epoch 毫秒。

**离线可见性。** Lite 的 `replayPending()` 当前重连只取一批 50 条、标记投递，`pendingMessages` 默认只看过去 24 小时。它确认的是网关传输，员工是否接单要看独立业务回执。给工单入口增加待受理、重试和失败提示。面板指令由 Lite outbox 持久重试。普通聊天离线积压按分页排空、逐条确认成功发送，工单消息以 Studio 接受回执结算。超龄显示「未受理，可重新交办」。不追补全部历史私聊作为工作。

源码参照 [Studio 看板](../../server/person-board.ts)、[Lite 消息入口](/Users/azusako/Project/AITools/aurabot-lite/server.mjs)、[Lite 绑定数据库](/Users/azusako/Project/AITools/aurabot-lite/src/db.mjs)、[Lite 用户模块示例](/Users/azusako/Project/AITools/aurabot-lite/aurabot-modules/virtual-workspace/index.mjs)、[Aurabot 1.2.0 类型](/Users/azusako/.dsh/profiles/desktop/node_modules/dsh-aurabot-qq/src/modules/aurabot.d.ts)。
