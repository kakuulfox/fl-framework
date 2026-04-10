# FL-Framework 网络层 RPC 流水号与 Proto 接入 Spec
> 更新时间：2026-04-01
> 状态：已确认方向，进入规范固化与项目接入收口阶段

## 0. 当前状态
截至 `2026-04-01`，框架网络层并不是“还没有 RPC 基础能力”的状态，而是已经具备了首轮可用实现：
- `NetChannelBase` 已支持 `send()`、`sendAsync()`、`sendCancelableAsync()`
- 框架内部已经统一使用 `sequence` 表达 RPC 请求序号
- `rpcCallId` 已保留为兼容旧协议字段名
- 已有 `Notify / Request / Response / Push` 四类消息语义
- 已支持 RPC 超时、主动取消、通道关闭时清理 pending RPC
- JSON codec 已支持 `type + seq + rpcCallId`
- protobuf helper 已支持旧包头结构，并能把 `rpcCallId` 兼容映射为 `sequence`
- 回归测试已覆盖 timeout、cancel、close cleanup、legacy `rpcCallId` 兼容、protobuf 头解析等关键路径

因此，本 spec 的重点不是“从零发明 RPC”，而是把已经存在但尚未完全产品化的网络层能力，整理成项目可落地、可交接、可跨引擎延续的正式规范。

## 1. 背景
当前框架网络层已经具备统一通道管理和 RPC 等待机制，但对于项目组真正接入时，仍存在几个断层：
- 框架内部已经有 `sequence` 语义，项目侧缺少正式接入规范
- JSON 与 protobuf 两条路径虽然都能用，但外部约束没有沉淀成统一文档
- protobuf 适配器已经兼容现有 Cocos 风格命名，但没有把约定写成清晰规则
- 项目组拿到 `GamePb.d.ts` / `MessageEnum` / 包头定义后，缺少一份“应该怎样接入 fl-framework”的标准说明
- 未来 Unity / Godot 如果沿用同一网络协议，也需要共享这一套规范，而不是再做一轮平台特化设计

## 2. 目标
本轮规范的目标是：
- 固化框架内外统一的 RPC 流水号语义
- 明确 `sequence` 与 `rpcCallId` 的兼容关系
- 定义 JSON / protobuf 两类协议的接入约束
- 给项目组一套基于现有 proto 生成物的稳定接入方式
- 保持单入口导入方式，不要求项目侧引用源码路径
- 为未来继续增强网络层提供清晰的 spec / plan 基线

## 3. 设计原则
### 3.1 内部统一，外部兼容
框架内部统一只认一套概念：
- `sequence`：RPC 序号
- `0`：非 RPC
- `> 0`：需要匹配 pending request

但对外要兼容旧项目仍在使用的：
- `rpcCallId`

也就是说：
- 新规范优先使用 `seq`
- 老协议可以继续只传 `rpcCallId`
- 框架内部会把两者收敛到同一套等待 / 匹配逻辑

### 3.2 通道层负责匹配，不侵入业务层
业务层只关心：
- 发请求
- 等响应
- 处理错误
- 需要时主动取消等待

业务层不应该自己维护流水号分配、超时表、pending map。

### 3.3 协议层可替换，但语义层要统一
JSON、protobuf、未来自定义二进制协议都可以有不同包头与序列化方式，但必须统一到相同语义：
- 消息命令号
- 消息类型
- RPC 流水号
- 错误码
- 业务消息体

### 3.4 保守兼容现有项目 proto 生成规则
对当前 Cocos 项目链路，规范优先兼容已经存在的：
- `MessageEnum`
- `CMD_XXX_RQ / CMD_XXX_RS / CMD_XXX_PUSH` 命名方式
- 旧包头里的 `rpcCallId`
- `GamePb.d.ts` 这类 protobuf 生成声明的实际结构

本轮不要求项目先改造全部 proto 或重做生成器。

### 3.5 取消 RPC 不默认通知服务端
当前只处理客户端本地等待的取消：
- 释放本地 pending request
- Promise 以取消结果结束

本轮不定义“取消后一定要通知服务端”的协议扩展。

## 4. 统一语义模型
### 4.1 消息类型
网络消息语义统一为四类：
- `Notify`：单向通知，不等回包，`sequence = 0`
- `Request`：请求消息，必须分配 `sequence > 0`
- `Response`：响应消息，命中某个 pending RPC
- `Push`：服务端主动推送，不命中 pending RPC

### 4.2 流水号语义
统一规则：
- `sequence = 0` 表示不参与 RPC 匹配
- `sequence > 0` 表示参与一次请求-响应匹配
- 同一通道内，pending request 必须以 `sequence` 为唯一键
- 框架只保证“单通道内唯一”，不要求跨通道全局唯一

### 4.3 兼容字段
兼容规则：
- 新协议字段名：`seq`
- 旧协议字段名：`rpcCallId`
- 当两者都存在时，优先使用 `seq`
- 当只有 `rpcCallId` 时，内部等价映射为 `sequence`

## 5. 协议接入规范
### 5.1 JSON 协议
JSON 协议建议标准字段如下：
- `cmd`：命令号
- `type`：消息语义，可为枚举值或字符串
- `seq`：RPC 流水号
- `rpcCallId`：兼容旧字段，可选
- `errorCode`：业务错误码，可选
- `payload`：消息体负载

新项目建议：
- 以 `type + seq` 为主
- `rpcCallId` 仅作为兼容字段保留

### 5.2 Protobuf 协议
protobuf 协议允许继续沿用当前项目的旧包头风格，只要满足：
- 包头中能解析出命令号
- 包头中能解析出 `rpcCallId` 或 `sequence`
- 响应消息与推送消息可通过命令号和命名规则推导消息类型

当前框架内已经固化的兼容规则是：
- `CMD_XXX_PUSH` 视为 `Push`
- 非 push 且 `sequence > 0` 时视为 `Response`
- 根据 `MessageEnum` 推导请求与响应消息名
- `CMD_CREATE_ACTOR_RQ -> CreateActorRq`
- `CMD_CREATE_ACTOR_RQ` 的响应类型推导为 `CreateActorRs`
- `CMD_XXX_PUSH` 推导为 `Sync...Rs` 形式的推送消息类型

这套规则本质上是在兼容当前 Cocos 项目已有 protobuf 命名方式，而不是强迫项目改协议。

## 6. 项目侧 Proto 接入要求
### 6.1 项目需提供的最小输入
项目如果使用 protobuf，至少要能提供：
- protobufjs 可读取的 `pbJson` 或等价描述对象
- `MessageEnum`
- 请求 / 响应 / 推送消息类型定义
- 包头格式说明

### 6.2 `GamePb.d.ts` 的定位
`GamePb.d.ts` 这类文件的主要作用是：
- 给项目侧业务提供消息体类型提示
- 与框架 helper 的命令号 / 消息名推导规则保持一致

框架层不要求直接依赖项目私有的 `GamePb.d.ts` 文件路径，但项目接入时要保证：
- 命令号与消息名映射一致
- 请求体、响应体类型名可被正确推导
- 生成规则不要和 `MessageEnum` 的命名约定冲突

### 6.3 推荐接入姿势
推荐接入分三层：
1. 通道层：`INetChannel`、连接、状态、超时、重连
2. 协议层：`JsonNetworkCodec` 或 `ProtobufNetworkChannelHelper`
3. 业务层：消息封装、handler、错误码语义、模块分发

项目侧仍然应保持单入口导入：

```ts
import { net } from "fl-framework";
```

而不是从源码路径深层引用内部实现。

## 7. 错误与边界语义
### 7.1 本地超时
当请求在指定时间内未收到响应时：
- pending request 必须被移除
- Promise 必须 reject
- 不要求自动重发

### 7.2 通道关闭
通道关闭时：
- 所有 pending RPC 必须立刻结束
- 不能遗留悬空 Promise
- 关闭来源要保留给上层排障

### 7.3 主动取消
业务主动取消等待中的 RPC 时：
- 应只影响本地等待句柄
- 不应破坏通道本身生命周期
- 本轮不要求向服务端发送取消消息

### 7.4 推送消息
推送消息不允许误命中 pending RPC。

即使其命令号与某个请求相关，也必须依赖消息类型与序号规则进行区分。

补充约束：
- `Push` 消息应显式标记为 `Push`
- `Push` 消息的 `sequence` / `rpcCallId` 应为 `0`
- 如果服务端错误地把一条消息标记为 `Response` 或兼容 `Unknown`，同时又携带了一个本地不存在的 `sequence`，当前框架会按“过期 RPC 响应”静默丢弃，而不会继续分发到业务 handler

这是一条当前运行时已固化的兼容策略，项目协议侧应避免发送这类歧义消息。

## 8. 跨引擎要求
这套规范必须满足跨引擎一致性：
- Cocos / Unity / Godot 共享相同的 RPC 语义层
- 不同引擎只在 socket 桥接与宿主对象层面有差异
- 协议 helper、codec、消息语义判断不能写成引擎私有逻辑

## 9. 验收标准
### 9.1 语义层验收
- `send()` 始终发送 `Notify`
- `sendAsync()` / `sendCancelableAsync()` 始终生成 `Request`
- `Response` 只会命中同通道内匹配的 pending request
- `Push` 不会误命中 pending request
- `seq` 与 `rpcCallId` 至少一者存在时，框架都能完成兼容解析
- 过期 RPC 响应不会被错误地下沉到业务消息处理器

### 9.2 JSON 协议验收
- 新协议 `seq` 可正常驱动 RPC 匹配
- 仅带 `rpcCallId` 的旧协议仍可正常工作
- `type` 缺失或异常时，行为符合兼容约定而不是无声错误

### 9.3 Protobuf 协议验收
- protobuf 包头能正确解析命令号、错误码、RPC 序号
- 命名规则能正确推导请求 / 响应 / push 消息类型
- 不要求项目修改现有 `MessageEnum` 和 `GamePb.d.ts` 才能接入

### 9.4 运行时验收
- RPC 超时、取消、通道关闭清理都有回归保护
- 项目组能够根据规范完成实际接入，不需要反查源码内部实现

## 10. Out of Scope
本轮明确不包含：
- 服务端取消通知协议
- 流式 RPC / 双向订阅流
- ACK 重发协议
- 网络消息可靠投递增强层
- 项目私有 proto 生成器改造
