# FL-Framework 项目侧 Proto Bridge 最小接入清单
> 更新时间：2026-04-01
> 关联 Spec：[network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
> 适用对象：使用 protobuf 协议接入 `fl-framework` 的项目组

## 1. 文档目标
这份文档只回答一件事：

项目如果已经有自己的 proto、`GamePb.d.ts`、包头结构，最少需要准备哪些输入，才能把它稳定接到 `fl-framework` 的网络层。

这份清单刻意不要求项目组阅读框架源码内部实现。

## 2. 先说结论
项目接入 protobuf 网络层，最少要准备 4 类输入：
1. `pbJson` 或等价的 protobufjs namespace 描述对象
2. `MessageEnum`
3. 包头定义
4. 业务消息声明与发送/接收约定

如果这 4 类输入齐全，框架就能把项目协议收敛进统一的：
- `Notify / Request / Response / Push`
- `sequence`
- `rpcCallId` 兼容字段
- pending RPC 匹配与超时管理

## 3. 必备输入清单
### 3.1 `pbJson`
项目需要提供 protobufjs 可读取的协议描述对象，例如：
- 由 proto 编译出的 json namespace
- 或运行时可被 `protobufjs.Root.fromJSON()` 直接识别的对象

用途：
- 初始化 `ProtobufNetworkChannelHelper`
- 建立消息名、枚举名、消息类型之间的映射

最低要求：
- 包含 `MessageEnum`
- 包含请求/响应/推送消息类型定义

### 3.2 `MessageEnum`
项目需要提供命令号与消息枚举名的映射。

最低要求：
- 每条协议消息都有稳定命令号
- 枚举命名尽量遵循当前框架默认兼容规则：
  - `CMD_LOGIN_RQ`
  - `CMD_LOGIN_RS`
  - `CMD_PLAYER_INFO_PUSH`

用途：
- 根据命令号推导请求/响应/推送消息类型
- 在收包时判断当前消息是 `Response` 还是 `Push`

### 3.3 包头定义
项目需要能明确描述当前网络包头里至少有哪些字段：
- 命令号 `cmd`
- RPC 流水号 `seq` 或 `rpcCallId`
- 错误码 `errorCode`（如果有）
- body 长度 / flags / 压缩标记等附加字段（如果有）

当前框架默认 protobuf helper 兼容的是：
- 命令号
- `rpcCallId`
- 错误码

如果项目包头和默认格式不同，就需要项目侧自定义对应的 header handler / send handler。

### 3.4 业务消息声明
项目需要明确：
- 哪些消息是请求
- 哪些消息是响应
- 哪些消息是推送
- 每条请求期望对应哪种响应消息

框架当前默认推导规则：
- `CMD_XXX_PUSH -> Push`
- 非 push 且 `sequence > 0` 时视为 `Response`
- `CMD_CREATE_ACTOR_RQ -> CreateActorRq`
- `CMD_CREATE_ACTOR_RQ` 的响应类型推导为 `CreateActorRs`

如果项目命名规则偏离太多，建议不要硬套默认推导，而是单独扩展 helper。

## 4. `GamePb.d.ts` 在接入中的定位
`GamePb.d.ts` 的作用不是给框架直接读文件路径，而是：
- 给项目业务层提供类型提示
- 确保业务写的消息体类型和 `MessageEnum` / proto 定义一致
- 让项目能稳定知道某条命令对应哪个请求体、响应体

所以项目接入时需要确认：
- `GamePb.d.ts` 里暴露的类型名，和 `MessageEnum` 推导出的消息名一致
- 请求体 / 响应体命名不要与默认规则冲突
- 如果存在历史别名或不规则命名，要在项目侧桥接层里做一次统一

## 5. 推荐接入分层
### 5.1 通道层
负责：
- connect / close
- 状态管理
- 心跳
- RPC timeout / cancel / pending cleanup

项目通常直接用：
- `net.INetChannel`
- `net.NetworkModule`

### 5.2 协议层
负责：
- 包头解析
- 消息体编码解码
- `cmd / sequence / errorCode / messageType` 标准化

项目通常选择：
- 默认 `ProtobufNetworkChannelHelper`
- 或基于它扩展自定义 helper

### 5.3 业务层
负责：
- 业务消息封装
- handler 分发
- 错误码语义解释
- 登录、角色、地图等模块化调用

业务层不应该自己做：
- 流水号分配
- pending RPC 管理
- 超时表维护

## 6. 接入前自检清单
项目组在正式接入前，至少先自检以下问题：
- 是否存在可供 `protobufjs` 读取的 `pbJson`
- 是否有稳定的 `MessageEnum`
- 命令号是否唯一
- 包头里是否能拿到 `seq` 或 `rpcCallId`
- 请求/响应/推送的命名规则是否稳定
- `GamePb.d.ts` 是否和 `MessageEnum` 命名保持一致
- 如果不一致，是否已有项目桥接层做统一

## 7. 最小接入流程
推荐最小流程：
1. 初始化 `ProtobufNetworkChannelHelper`
2. 调用 `initProtocol(pbJson)`
3. 创建通道并注册 helper
4. 用一条最简单的 request/response 验证 `sequence` 匹配是否正常
5. 再验证 push、timeout、close cleanup、cancel

## 8. 不建议的做法
以下做法不建议继续：
- 业务层自己维护 `rpcCallId`
- 业务层直接深路径 import 框架内部源码
- 项目协议命名完全无规则，却希望默认 helper 自动推导全部正确
- 把 protobuf 包头差异直接塞进业务层逻辑

## 9. 推荐配套文档
接入时建议一起看：
- [network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
- [network-rpc-sequence-and-proto-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-plan.zh-CN.md)
- [network-adapter-migration.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-adapter-migration.md)

## 10. 结论
项目侧 proto bridge 真正需要准备的，不是“研究框架源码”，而是把下面 4 件事固定好：
- `pbJson`
- `MessageEnum`
- 包头定义
- 业务消息命名规则

这 4 件事稳定后，`fl-framework` 的网络层就能以较低侵入方式接入现有项目协议。
