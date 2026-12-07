---
name: module-map
title: "fl-framework 模块地图"
tags: ["project", "modules", "map"]
---

# 模块地图

> 返回 [文档中心总导航](../README.md) · [项目概览](overview.md)

## 1. 构建导出入口 (`src/entries/*`)

- 纯内核入口：`src/fl-framework-core.ts` / `src/entries/fl-framework.core.ts`
- 默认入口（Cocos Profile）：`src/fl-framework.ts` -> `src/entries/fl-framework.cocos.ts`
- Godot Profile 入口：`src/entries/fl-framework.godot.ts`
- Unity Profile 入口：`src/entries/fl-framework.unity.ts`
- 全量聚合入口：`src/entries/fl-framework.all.ts`
- 按需子包入口：`mvvm.ts`、`protobuf.ts`、`profiler.ts`、`datatable.ts`、`minigame.ts`、`hot-update.*.ts`、`full.*.ts`

## 2. 核心基础与业务模块 (`src/*`)

- `base` / `util`：`FLFrameworkLaunch` 模块调度、`ReferencePool`、`EventPool`、环形 `Queue`、`FLFrameworkLinkedList`、`FLAsyncTaskQueue`、`FLLogger`
- `event`：零分配事件总线（支持幂等退订闭包与 `unsubscribeByOwner`）
- `fsm` / `procedure`：有限状态机与全局游戏流程控制
- `timer`：分组倍速受控帧定时器、倒计时与 `waitSeconds`
- `audio`：5 总线混音、BGM 压栈交叉淡入淡出、语音自动闪避（Ducking）与 SFX 并发限流
- `asset`：`O(1)` 引用计数资源与 Bundle 管理、`FLAssetScope` 作用域持有、低内存回收与泄漏图谱
- `object-pool`：`O(1)` 按名空闲栈实例对象池
- `ui`：五层商业 UI 栈、页面导航栈、模态/截图冻结协调器与 `VirtualListController`
- `entity`：实体分组池化加载与父子层级挂载
- `network` / `http`：WebSocket & 字节流拆包通道、`sequence` 超时 RPC、心跳重连与可插拔 HTTP 客户端
- `datatable`（子包）：`O(1)` 多维索引强类型配置表、外键完整性校验与影子表事务热替换
- `storage`：三级作用域 KV/JSON 存储与 `ResilientStorageBackend` A/B 双槽自愈 + HMAC-SHA256 防篡改后端
- `mvvm`（子包）：零 `new Function` 响应式数据绑定
- `red-dot` / `guide` / `localization`：深度分桶红点树、步骤化条件引导状态机、多语言格式化
- `hot-update`（子包）：差分清单规划、断点续传、版本槽隔离与启动崩溃自动回滚
- `diagnostics` / `profiler`（子包）：全模块运行态快照与移动端悬浮监控面板

## 3. 多端适配层 (`adapter/*`) 与示例模板 (`examples/*`)

- `adapter/cocos` + `examples/cocos/cocos-start-template`：Cocos Creator 3.8+ 适配与商业模板
- `adapter/godot` + `examples/godot/godot-start-template`：Godot 4 + GodotJS 适配与商业模板
- `adapter/unity` + `examples/unity/puerts-start-template`：Unity + PuerTS 适配与商业模板
- `adapter/minigame`（经由 `fl-framework/minigame` 导出）：微信 / 抖音 / 支付宝 / 快游戏薄适配层
- `adapter/common`：跨适配器通用逻辑地址解析器
