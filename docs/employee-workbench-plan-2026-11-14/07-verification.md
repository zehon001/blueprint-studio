# 现状核验、验收矩阵与切换步骤

## 本次实际核验

工作树为 `feat/pure-blueprint-workflow@63b7d77` 加未提交改动。复制当前源码和模板到临时目录，使用仓内已安装依赖，隔离 projects/people/blueprints/library。Node 24.19.0、npm 11.17.0。浏览器为独立临时配置的 Chrome。实拍图只含生成的示例人员。核对了已安装的 `dsh-aurabot-qq@1.2.0` 模块类型与入口，并只读检查 Lite 源码。真实 DSH 模型调用、真实私聊、adb、飞书 CLI 和长期员工错误率没有取样。

| 操作 | 本次结果 | 能说明什么 |
| --- | --- | --- |
| `npm run typecheck`、`npm run build` | 两者退出码 0。Vite 提示大块体积，editor JS 5,124.32 kB，gzip 1,527.45 kB。 | 工作树可构建。有首屏拆包空间，体积不能换算成实测网络耗时。 |
| `npm run roundtrip` | 23/23 通过。 | 仓内已覆盖的脚本/图样例可往返。 |
| `./node_modules/.bin/tsx --test 'src/**/*.test.ts' 'server/**/*.test.ts'` | 873 项，872 通过。千节点布局在与其他检查并发时 507.6ms，超过 500ms 断言。单独重跑 `src/blueprint/view/perf.test.ts`，4/4 通过，对应布局 136.1ms。 | 记录为对负载敏感的性能测试。保留阈值，固定测量条件和机器再判断长期退化。 |
| `BP_E2E_BASE=http://127.0.0.1:18790 npm run e2e` | 隔离后端在线，9/9 通过，0 skip。 | 项目/资产/函数库/转译等 HTTP 流程可用。这组 E2E 不包含浏览器、真实 DSH 和私聊。 |
| 浏览器实走 | 打开项目管理器、空编辑器、空首页、三名示例员工与工具页，展开文件树，双击日志蓝图，运行，控制台输出 `10`。 | 实拍揭示小地图遮挡、重复任务数、常驻空面板和与状态无关的底栏。 |
| Chrome 元素边界 | 1440×900 时图面约 699×496。1280×800 时约 579×428（整窗 24.2%）。有两项待办时人员首屏人物头部在两尺寸分别约 129px、157px 高。 | A/B 用相同视口、全新布局、同一夹具，以 `document.querySelector(".react-flow").getBoundingClientRect()` 的实际 DOM 元素尺寸比较。 |
| 工单失败后的蓝图业务输出 | 临时员工、同一个 run/node/内容，首次只入队。模拟看板进入 failed 并写 error sidecar，随后复用终态。得到 `board=failed, outer=true, pinOk=true`，message 写明「任务失败」。未调用模型。 | 证明 A01 的「复用终态」缺陷。源码的等待终态分支也写死业务 ok，实施时分两条行为回归。 |

### 复现实拍与基线

在源码副本中操作。命令中的端口仅供本地核验。工作台新入口上线前，默认从根地址进入项目管理器。

```bash
# 先进入包含 package.json、node_modules 的 Studio 工作树或同版本副本
review_root="$(mktemp -d)"
export BP_PROJECTS_ROOT="$review_root/projects"
export BP_PEOPLE_ROOT="$review_root/people"
export BP_BLUEPRINTS_ROOT="$review_root/blueprints"
export BP_LIBRARY_ROOT="$review_root/library"
export BP_DSH_URL=http://127.0.0.1:1
export BP_DSH_TOKEN=fixture-only
export PORT=18790
node --import tsx server/index.ts
```

第二个终端在该源码副本执行，build 会写该副本的 dist。运行 API 冒烟时确认输出 9 项实际执行，现有脚本在服务离线时可能全跳过并以成功退出。不要把仅 skip 的结果用于放行。

```bash
npm run typecheck
npm run roundtrip
npm run build
./node_modules/.bin/tsx --test 'src/**/*.test.ts' 'server/**/*.test.ts'
curl -fsS http://127.0.0.1:18790/api/health
BP_E2E_BASE=http://127.0.0.1:18790 npm run e2e
```

测试完 API 后，用独立浏览器配置打开该端口根路径。在进入编辑器之前，于根页面同域设置 `bps.settings.v1` 的 `libraryRoot` 为上面临时库的绝对路径。当前编辑器启动会 POST 此设置，空值会清除服务端的库根覆盖。创建日志分析器项目，从文件系统的 `assets → blueprint → main` 打开主图。三名样例员工可用 `POST /api/personnel` 创建，待办用 `POST /api/personnel/:id/tasks`，均无需真实模型。人员页的「发布任务」仅入队。

### A01 的精确复现

使用 `server/personnel-handler.test.ts` 已有的临时工作区和 `invokePersonnelNode`。建立夹具 `personId=P, __runId=R, __nodeId=N, title=T, content=C, autoRun=false, waitForCompletion=false`，首次调用应建一条 pending。用原文件名将该条测试任务移到 `TASKBOARD/failed/` 并在同目录写同基名 `.error.txt`。再以完全相同来源、标题内容和 `waitForCompletion=true` 调用。当前能读到「任务失败」但 `outputs.ok===true`。修复后要求 transport 成功、taskId 相同、status=failed、accepted=true、succeeded=false、业务 ok=false，工单数仍为 1。再测正常等待时从 running 转 failed，而非仅测复用路径。

## 未来验收矩阵

每项需保留 taskId、attemptId、工具版本、必要事件序号、最终看板和聊天消息数。下面是待实施项目的预期结果。业务流水与调试原文只保存合成或经许可的脱敏材料。

| 编号 | 操作与注入点 | 必需结果 |
| --- | --- | --- |
| V01 | A、B 两个私聊各绑定一人，重名。各发「统计」，A 再查 B 的 taskId。 | 创建两单，归属不同。越权查询与下载均拒绝，回复无其他人的任务内容。 |
| V02 | 同一 messageId 同时投 10 次；再发相同内容的新消息。 | 原消息对应 1 单、1 个受理回执，新消息是第 2 单。冲突内容返回 409。 |
| V03 | Bot 面板点交办后再刷新重送同 directiveId；发送普通回复、收到结果回执。 | 交办 1 单，普通回复和回执各 0 单，无自循环。 |
| V04 | 断在「SQLite 已提交/未写板」「板已写/未更新操作」「DSH 已接收/尚未记完成」。 | 使用固定 ID 补写只出现一份任务，未知的外部执行先对账。读状态不产生第二个会话。 |
| V05 | 两单在队列中，只停止其中一单；中途断开 DSH；另测停止整队。 | 区分请求中、确认、无法确认。单停不取消另一单，整停保留 pending。 |
| V06 | 移动到 completed 后延迟写 sidecar，缺产物、文件太大、路径不归当前尝试分别测试。 | 补齐前核验中，失败可见原因，没有成功回执。不允许读取越界/其他工单文件。 |
| V07 | 启用一个发布工具，普通保存三次、F5 一次；在 DSH 执行时关闭编辑器。 | 普通保存 0 次外部调用，显式试跑按设置执行一次。后台工单可在无浏览器时完成并回放。 |
| V08 | 两份相同图同 nodeId 并发，取消一份；等候动作超时；中途断 WS。 | 变量、引脚和人员范围独立。恢复后补齐语义事件，终态及产物各一次，低层丢帧显示省略。 |
| V09 | 修改草稿、更新依赖、禁用工具、撤回版本，读取旧 runId，再启动已撤回版本。 | 历史运行按原 hash 展示，新启动被拒绝，当前授权和运行详情分开。 |
| V10 | 完成后 Lite 首次投递已写 DB、ack 前断连，再回放 outbox。期间换绑/禁用另做一组。 | 同一 receiptId 只对应一条消息。停用或换绑搁置旧回执，不发到新对话。 |
| V11 | 在临时副本读取旧任务、缺 source 或 sidecar 的历史目录，重复导入，再重试一份失败交付。 | 历史可查、缺字段标未知，数量稳定。首次尝试证据和归因保留。 |
| V12 | 运行平台下线、成员一成一败、团队关系循环，员工申领未授权工具。 | 阻塞/部分交付有原因、环路有边界、未授权拒绝且无副作用，父工单只展示允许的结果。 |
| V13 | 用 L01–L07 跑基线与候选版本，在私聊退回再修复。 | 看见旧失败与新通过；反例通过；可撤回；真实成效和离线通过分开。 |
| V14 | 新旧布局、三种桌面宽度及手机，键盘、200% 缩放、少动效。 | 02 的可用空间与核心操作达标。草稿不因后台刷新丢失。桌面两步内到失败证据。 |
| V15 | 产生 100 名模拟员工、每人 200 条任务，开启看板及 10 个观察者；单独做千节点布局测量。 | 以同机基线记录 p50/p95、全表扫描次数、事件丢失数和首屏资源。试点目标为摘要列表 p95 < 500ms，增量不会按「观察者×历史任务」反复读详情。 |
| V16 | Lite 离线期间积压 51 条待派消息并造一条超龄消息。恢复；另测 Bot 静默、未绑定、试运行。 | 分页可排空、超龄给解释；未受理操作可查询；试运行不建真单，普通闲聊不被误当工单。 |

## 试点与退回

1. 记录 Lite 数据库一致性备份和绑定 revision、Studio work.sqlite、人员目录/真实工作区、项目草稿与发布快照。在线 SQLite 使用 backup API 或先停写并带 WAL 一致性备份。用临时服务恢复一次，核对工单数、绑定数、文件摘要。
2. 配置独立的 `bridgeEnabled`、`headlessToolsEnabled`、`workbenchDefault`、`learningPublishEnabled` 四个建议开关。先对合成数据做影子读取、对比旧看板。影子阶段不投递消息也不启动第二个执行者。
3. 在指定测试私聊打通实际已安装 Aurabot 模块 → Studio → DSH 员工 → 只读日志工具 → 回原会话；保留接单、运行、验收和投递时间。只交付到该测试会话。若真实模型、插件或令牌不可用，明确标为「仅通过模拟」，不要把 E2E 单测升级为系统实测。
4. 单员工试点至少覆盖正常、退回、断线、取消。出现在错误会话投递、校验失败仍报告成功、相同消息重复执行任何一种情况，暂停新的绑定派单。通过原工单核对已发生的副作用与待发回执。
5. 回退顺序为关闭新接单 → 暂停 outbox 并清点已提交回执 → 处理或明确终止在途运行 → 禁用相应工具/经验版本 → 还原旧入口。保留已受理工单和历史投影。采用前向可兼容的增量表/字段，恢复服务时重放未确认项；不要用覆盖整库来回退一条绑定。
6. 试点记录列出基准版本、环境、是否真 DSH、是否真消息、每项 V 编号结果、截取的回执编号、失败原因和待测项。版本间比较用同一套样例和同一视口。
