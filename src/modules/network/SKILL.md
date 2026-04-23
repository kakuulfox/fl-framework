---
name: network
title: "fl-framework network 模块"
tags: ["module", "network", "domain"]
---

# network 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：network
- **路径**：src/network

## 主要职责

- 提供网络通道、连接状态、RPC、心跳与关闭语义
- 向项目协议层暴露 JSON / protobuf 兼容扩展点
- 为适配器层和项目侧 socket bridge 提供统一网络抽象

## API 文档

- [docs/api/module-network.md](../../../docs/api/module-network.md)

## 关键公开能力

- `NetworkModule`
- `INetworkModule`
- `INetChannel`
- `INetChannelHelper`
- `INetworkReconnectPolicy`
- `INetworkReconnectContext`
- `INetRpcRequest`
- `NetChannelState`
- `NetChannelCloseSource`
- protobuf 扩展与消息装饰器

## 依赖关系

- 上游依赖：`base`、引用池、异常与异步调度能力
- 同层协作：与 `event`、`procedure`、适配器 network helper / bootstrap 协同
- 下游影响：项目协议层、socket 桥接、真实项目网络验证链路

## 测试要求

- 单元测试：覆盖 network 模块核心业务规则和边界分支
- 集成测试：覆盖 reconnect、pending rpc、close source、codec 与 protobuf helper
- 回归验证：重点覆盖 `sequence`、`rpcCallId` 兼容、取消等待、错误映射与 late event 处理

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- RPC 规范：[../../../docs/network-rpc-sequence-and-proto-spec.zh-CN.md](../../../docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
- RPC 实施计划：[../../../docs/network-rpc-sequence-and-proto-plan.zh-CN.md](../../../docs/network-rpc-sequence-and-proto-plan.zh-CN.md)

## Runtime Profiler 自动埋点

- `NetworkModule` 在 channel 创建/销毁、连接、关闭、错误、心跳丢失和重连调度时自动写入 profiler timeline。
- 网络诊断应暴露 channel、state、url、heartbeat、pending request、重连策略和错误摘要，便于移动端运行时排障。
- 协议层或 adapter 可追加上下行字节、延迟、丢包和业务错误码，但不得绕开框架统一 timeline。
