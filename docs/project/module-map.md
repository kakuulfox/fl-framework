---
name: module-map
title: "fl-framework 模块地图"
tags: ["project", "modules", "map"]
---

# 模块地图

## 核心入口

- 核心公开导出：[src/fl-framework-core.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework-core.ts)
- 默认框架入口：[src/fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts)
- Cocos 构建入口：[src/entries/fl-framework.cocos.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.cocos.ts)
- Unity 构建入口：[src/entries/fl-framework.unity.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.unity.ts)
- Godot 构建入口：[src/entries/fl-framework.godot.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.godot.ts)

## 核心基础模块

- `base`：框架启动、模块调度、异常、日志、引用池等基础能力
- `util`：队列、栈、链表、UUID 等通用数据结构与工具能力

## 业务模块

- `asset`：统一资源加载、owner/scope 持有、释放、诊断与 bundle 策略
- `diagnostics`：统一运行时快照、调试 provider、内存采样与玩家可视化调试数据层
- `ui`：UI 控制器、分组、展示、回收与实例生命周期
- `entity`：实体创建、分组、挂载、回收与显示控制
- `network`：通道、连接、RPC、重连、协议桥接与编解码扩展
- `http`：HTTP 请求能力
- `fsm`：有限状态机
- `procedure`：全局流程控制
- `task`：任务与异步任务链
- `localization`：本地化文本与语言切换
- `storage`：全局、账号、角色、会话等分级本地存储
- `object-pool`：对象池
- `mvvm`：数据绑定
- `event`：事件系统
- `helper`：对业务模块和适配器可复用的辅助能力
- `entries`：构建导出入口

## 适配器模块

- `adapter/cocos`：当前最完整的宿主适配实现
- `adapter/unity`：Unity / `puerts` 方向适配层
- `adapter/godot`：Godot 方向适配层
- `adapter/common`：跨适配器共享逻辑，如逻辑资源地址解析

## 示例与验证

- Unity 示例工程：[examples/unity/puerts-start-template/README.md](/E:/project/cocos/workspace/godmud/fl-framework/examples/unity/puerts-start-template/README.md)
- 回归测试入口：[tests/regression/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/tests/regression/index.ts)
- 构建脚本：[gulpfile.js](/E:/project/cocos/workspace/godmud/fl-framework/gulpfile.js)

## 维护建议

如果是新的维护者或新的 AI，会优先从以下顺序进入：
1. `docs/framework-handoff.zh-CN.md`
2. `docs/project-ai-handoff-entry.zh-CN.md`
3. `docs/project-usage-guide.zh-CN.md`
4. `docs/project/*`
5. `src/fl-framework-core.ts` 与 `src/entries/*`
