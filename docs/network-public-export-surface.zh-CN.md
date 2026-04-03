# 网络公开导出面约束

> 更新时间：2026-04-01
> 关联计划：`docs/network-rpc-sequence-and-proto-plan.zh-CN.md`
> 目标任务：`TODO-C2`

## 1. 文档目的
这份文档用于明确：
- 项目侧在网络相关能力上应该从哪里导入
- 哪些 network namespace / adapter / codec 属于稳定公开面
- 哪些能力虽然存在于仓库内，但不建议项目长期直接依赖

## 2. 总原则
### 2.1 项目侧只认单入口
正式项目推荐方式始终是：

```ts
import { net, CocosNetworkChannelHelper, JsonNetworkCodec } from "fl-framework";
```

项目侧不应依赖：
- `src/network/**`
- `adapter/**`
- 仓库内部相对路径

### 2.2 语义层优先于实现层
对项目侧真正稳定的契约是：
- `Notify / Request / Response / Push`
- `sequence`
- `rpcCallId` 兼容语义
- 通道生命周期
- timeout / cancel / close cleanup

helper、codec、bootstrap 的公开价值，在于把这些语义安全接入项目，而不是暴露所有内部 plumbing。

### 2.3 适配层公开的是“接入入口”，不是“内部拼装顺序”
项目可以稳定使用：
- helper
- codec 契约
- bootstrap / bind 入口

但不应假设：
- 某个内部 header handler 的具体拼装顺序
- 某个 private class 永远不变
- 某个测试用内部对象可直接作为业务契约

## 3. 当前稳定公开面
### 3.1 核心网络命名空间 `net`
项目侧可稳定使用：
- `net.INetChannel`
- `net.INetworkModule`
- `net.INetRpcRequest`
- `net.NetChannelState`
- `net.NetChannelCloseSource`
- `net.NetMessageType`
- `net.resolveNetMessageType`
- `net.resolveNetMessageSequence`
- `net.NetworkModule`
- `net.event.*`
- `net.protobuf.*`
- `net.adapter.*`（面向扩展层）

说明：
- `net.*` 是业务层与项目桥接层的主入口
- 其中 `net.adapter.*` 更偏向协议/适配扩展层，不建议纯业务层大量直接依赖

### 3.2 `net.adapter.*`
以下类型属于“稳定的扩展层公开面”：
- `net.adapter.BaseNetworkChannelHelper`
- `net.adapter.StringNetworkChannelHelper`
- `net.adapter.NetRequestObject`
- `net.adapter.NetResponseObject`
- `net.adapter.NetSendStream`
- `net.adapter.NetMessageCMDHandler`
- `net.adapter.NetMessageHandler`

适合使用场景：
- 引擎适配器
- 自定义网络协议 helper
- protobuf / json / 自定义二进制协议封装
- 网络调试与协议桥接工具

不建议使用场景：
- 普通业务模块直接操作 `NetRequestObject / NetResponseObject`
- 业务层自己维护发送流与头部处理细节

### 3.3 protobuf 扩展层
当前可稳定使用：
- `net.protobuf.ProtobufNetworkChannelHelper`
- `net.protobuf.ProtobufMessageSendHandler`
- `net.protobuf.ProtobufMessageReceiveHeaderHandler`
- `net.protobuf.ProtobufMessageReceiveBodyHandler`

适合：
- 项目采用 protobuf 协议
- 项目已有 `MessageEnum` 与 `pbJson`
- 项目希望兼容当前 `CMD_XXX_RQ / RS / PUSH` 风格

不建议：
- 业务层直接依赖内部推导细节而不写项目接入说明
- 命名规则完全不一致时仍强行复用默认 helper

### 3.4 Cocos 网络适配入口
项目侧可稳定使用：
- `CocosNetworkChannelHelper`
- `JsonNetworkCodec`
- `NetworkCodec`
- `EncodedPacket`
- `cocosAdapter.CocosNetworkChannelHelper`
- `cocosAdapter.JsonNetworkCodec`

定位：
- 这是当前最成熟、最接近真实项目的网络接入入口
- 默认适合 JSON 协议或“按 `EncodedPacket` 标准化后再自定义编解码”的项目

### 3.5 Unity / Godot 网络适配入口
项目侧可稳定使用：
- `UnityNetworkChannelHelper`
- `UnityJsonNetworkCodec`
- `UnityNetworkCodec`
- `UnityEncodedPacket`
- `createUnityNetworkChannel`
- `GodotNetworkChannelHelper`
- `GodotJsonNetworkCodec`
- `GodotNetworkCodec`
- `GodotEncodedPacket`
- `createGodotNetworkChannel`

定位：
- 这些入口属于“项目桥接层可使用的稳定接入面”
- 工程级成熟度目前仍弱于 Cocos，需要真实项目继续验证

## 4. 当前不建议项目直接依赖的内容
以下内容虽然存在于仓库内，但不建议作为项目长期公开契约：
- `src/network/impl/**`
- `src/network/stream/**`
- `src/network/impl/handler/**` 中只为内部拼装服务的类
- 适配器文件里的未导出内部 header/body/send handler
- 测试专用或回归专用的辅助类

判断原则：
- 如果一个能力已经能通过 `net.*` 或适配器公开入口拿到，就不要再依赖更深路径
- 如果一个类型明显是内部 plumbing，就不要把它当项目 API

## 5. 推荐导入方式
### 5.1 业务层常用
```ts
import { net } from "fl-framework";
```

### 5.2 protobuf 项目桥接层
```ts
import { net } from "fl-framework";

const helper = new net.protobuf.ProtobufNetworkChannelHelper();
```

### 5.3 Cocos 项目
```ts
import { CocosNetworkChannelHelper, JsonNetworkCodec } from "fl-framework";
```

### 5.4 Unity / Godot 项目桥接层
```ts
import { UnityNetworkChannelHelper, GodotNetworkChannelHelper } from "fl-framework";
```

## 6. 后续治理原则
后续如果新增网络公开能力，建议先判断：
1. 这个能力是否真的是项目侧需要长期依赖的契约
2. 是否已经能通过 `net.*` 或适配器命名空间提供
3. 是否只是内部拼装细节
4. 是否需要回归测试保护导出面
5. 是否需要同步更新 `project-usage-guide`、`framework-handoff` 与网络接入文档

## 7. 结论
当前网络公开面已经足够支撑：
- 业务层通过 `net.*` 使用统一语义
- 项目桥接层通过 `net.adapter.*`、`net.protobuf.*` 或各引擎 helper 完成接入

下一步治理重点不是继续放大导出面，而是把真正稳定的公开面维持住。
