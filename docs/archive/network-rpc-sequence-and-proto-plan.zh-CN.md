# FL-Framework 网络层 RPC 流水号与 Proto 接入实施计划

> 关联 Spec：[network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
> 创建日期：2026-04-01
> 状态：已确认，待按优先级实施

## 1. 技术方案概述
这轮计划不是把网络层推倒重做，而是在现有网络内核已经具备 `sequence / rpcCallId` 兼容能力、RPC 句柄、protobuf helper 与回归测试的基础上，继续把项目接入规范、公开接口边界和测试口径收口完整。

整体策略分三段：
- 先固化现有语义和公开契约，避免“代码有能力、项目不会接”
- 再补项目侧 protobuf / `GamePb.d.ts` 接入说明与最小桥接方案
- 最后补强自动化验证和迁移文档，形成长期稳定基线

## 2. 技术决策
### 2.1 方案选型
本轮采用“增量收敛”方案，而不是重写网络层。

选择理由：
- 当前代码已具备 RPC 主链路能力
- 回归测试已覆盖关键路径
- 继续重写会放大回归风险
- 项目真实缺口主要在接入规范、协议契约和验收口径，而不是底层 `pending map` 本身

### 2.2 外部依赖
- `protobufjs`
- 现有项目 proto 生成产物，例如 `pbJson`、`MessageEnum`、`GamePb.d.ts`

### 2.3 内部依赖
- `src/network/impl/net-channel-base.ts`
- `src/network/impl/net-request-object.ts`
- `src/network/impl/net-response-object.ts`
- `src/network/enum/net-message-type.ts`
- `src/network/extensions/protobuf/*`
- `adapter/common/json-network-codec.ts`
- `adapter/cocos/network/cocos-network-channel-helper.ts`
- `tests/regression/index.ts`
- `docs/project-usage-guide.zh-CN.md`
- `docs/framework-handoff.zh-CN.md`

## 3. 任务拆解
### 3.1 Runtime / 协议核心
- [x] **TODO-S1: 固化公开 RPC 语义与兼容字段约束**
  - **描述**：统一整理 `Notify / Request / Response / Push` 与 `sequence / rpcCallId` 的框架公开语义，检查核心接口注释、导出面和 API 文档是否一致。
  - **涉及模块**：`src/network`
  - **涉及文件**：`src/network/enum/net-message-type.ts`、`src/network/interface/i-net-channel.ts`、`src/network/interface/i-net-rpc-request.ts`、`src/network/index.ts`
  - **依赖**：无
  - **验收标准**：项目侧只看公开类型与文档即可理解 RPC 语义，不必再反查内部实现。

- [x] **TODO-S2: 收敛 protobuf 命名推导与项目 proto 接入边界**
  - **描述**：梳理 `MessageEnum`、请求/响应类型名推导、push 命名兼容规则，明确哪些规则属于框架默认约定，哪些属于项目必须满足的输入约束。
  - **涉及模块**：`src/network/extensions/protobuf`
  - **涉及文件**：`src/network/extensions/protobuf/protobuf-network-channel-helper.ts`、`src/network/extensions/protobuf/protobuf-message-send-handler.ts`、相关文档
  - **依赖**：`TODO-S1`
  - **验收标准**：能清楚说明当前 protobuf helper 对 `CMD_XXX_RQ / RS / PUSH` 的推导规则，并形成文档约束。

- [x] **TODO-S3: 定义项目侧 proto bridge 最小接入面**
  - **描述**：沉淀项目接入时最少需要提供的 `pbJson / MessageEnum / 包头定义 / 消息声明` 输入，形成不依赖源码路径的接入清单。
  - **涉及模块**：网络接入规范
  - **涉及文件**：`docs/project-proto-bridge-minimum-checklist.zh-CN.md`、`docs/project-usage-guide.zh-CN.md`
  - **依赖**：`TODO-S2`
  - **验收标准**：项目组能按清单准备协议输入，不需要从旧项目代码里反向猜测框架要求。

### 3.2 文档 / 交接 / 导出治理
- [x] **TODO-C1: 补齐网络层项目接入文档与 handoff 索引**
  - **描述**：把 RPC 流水号规范、protobuf 接入约束、迁移边界同步到项目接入指南和 handoff 文档。
  - **涉及模块**：文档与交接
  - **涉及文件**：`docs/project-usage-guide.zh-CN.md`、`docs/framework-handoff.zh-CN.md`、必要时修复旧网络文档乱码
  - **依赖**：`TODO-S1`、`TODO-S2`
  - **验收标准**：新 AI 或新同学可以从 handoff 文档快速找到网络接入规范入口。

- [x] **TODO-C2: 收敛适配层 network helper 的公开导出面说明**
  - **描述**：明确哪些 network adapter/helper/codec 类型属于对项目开放的稳定能力，哪些只建议用于适配层与扩展层。
  - **涉及模块**：`adapter/common`、`adapter/cocos`、`src/network`
  - **涉及文件**：`docs/network-public-export-surface.zh-CN.md`、相关 JSDoc 与索引文档
  - **依赖**：`TODO-S1`
  - **验收标准**：避免项目侧未来出现深路径引用或误依赖底层 plumbing 类型。

### 3.3 测试 / 回归 / 验证
- [x] **TODO-G1: 补齐网络 RPC 接入回归矩阵**
  - **描述**：在现有回归基础上，补强 `seq 优先`、`rpcCallId 回退`、protobuf 推导、取消与关闭清理等场景的矩阵说明，必要时增加回归用例。
  - **涉及文件**：`tests/regression/index.ts`、`docs/network-rpc-regression-matrix-and-test-report.zh-CN.md`
  - **依赖**：`TODO-S1`、`TODO-S2`
  - **验收标准**：关键 RPC 场景均有自动化回归保护，兼容路径不依赖人工记忆。

- [x] **TODO-G2: 形成项目级验证模板**
  - **描述**：给真实项目接入准备一份最小验证清单，覆盖连接、请求、响应、推送、超时、取消、错误码与断线恢复观察点。
  - **涉及文件**：`docs/network-project-validation-baseline.zh-CN.md`
  - **依赖**：`TODO-S3`、`TODO-G1`
  - **验收标准**：项目组第一次接入网络协议时，有固定验证顺序与结果记录模板。

## 4. 依赖关系与执行顺序
推荐顺序：
- `TODO-S1 -> TODO-S2 -> TODO-S3`
- `TODO-S1 + TODO-S2 -> TODO-C1`
- `TODO-S1 -> TODO-C2`
- `TODO-S1 + TODO-S2 -> TODO-G1`
- `TODO-S3 + TODO-G1 -> TODO-G2`

可并行项：
- `TODO-C2` 可在 `TODO-S1` 完成后并行推进
- `TODO-C1` 与 `TODO-G1` 可在 `TODO-S2` 完成后并行推进

## 5. 测试标准
### 5.1 单元 / 回归测试标准
需要覆盖以下点：
- `send()` 产生 `Notify`
- `sendAsync()` 产生 `Request` 且分配 `sequence`
- `sendCancelableAsync()` 可主动取消
- `Response` 仅命中正确 `sequence`
- `Push` 不命中 pending request
- `seq` 优先于 `rpcCallId`
- 仅有 `rpcCallId` 时仍可完成兼容
- protobuf 包头解析出的 `sequence` 可驱动 RPC
- 通道关闭时 pending request 全部释放

### 5.2 集成 / 场景验证标准
需要至少验证以下场景：
- 场景 1：JSON 协议新字段接入
  - 前置条件：codec 输出 `type + seq`
  - 操作步骤：发送 request，接收 response
  - 期望结果：正常命中 pending RPC
- 场景 2：protobuf 旧包头兼容接入
  - 前置条件：仅提供 `rpcCallId`
  - 操作步骤：发送 request，解析 response
  - 期望结果：框架内部正确映射为 `sequence`
- 场景 3：push 不误匹配
  - 前置条件：通道存在 pending RPC
  - 操作步骤：接收 push 消息
  - 期望结果：pending RPC 保持等待状态
- 场景 4：主动取消与通道关闭
  - 前置条件：存在等待中的 RPC
  - 操作步骤：主动取消或关闭通道
  - 期望结果：本地 pending 全部结束，无悬空 promise

## 6. 风险与缓解
| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 项目 proto 命名规则与 helper 推导不一致 | 响应类型无法自动匹配 | 先固化命名约束，并为项目接入提供检查清单 |
| 旧项目只认 `rpcCallId` | 新规范难以直接落地 | 保持 `seq -> rpcCallId` 兼容回退，不强推一次性迁移 |
| 项目组误用底层 adapter 类型 | 导入面失控、后续升级困难 | 在文档中明确稳定公开面与不建议直接依赖的类型 |
| 只做框架回归不做项目验收 | 接入时仍可能踩坑 | 增加项目级验证模板与真实项目首接清单 |

## 7. 开放问题
- 是否需要在后续阶段为 protobuf helper 提供“可配置消息名映射策略”，以兼容不完全遵循 `CMD_XXX_RQ / RS / PUSH` 的项目。
- 是否需要在下一轮单独立 spec，设计“服务端感知的 RPC 取消协议”。
