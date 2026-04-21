---
name: runtime-diagnostics-debug-module
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - src/base
  - src/diagnostics
  - src/asset
  - src/ui
  - src/entity
  - src/network
  - src/object-pool
  - tests/regression
  - docs
  - docs/api
flags:
  - cross_module
  - complex_feature
  - multi_file_change
  - public_api_change
---

## 背景

当前框架已经具备资源诊断图和若干模块局部查询接口，但缺少一个统一的运行时诊断入口。项目侧如果要做玩家可见的 Debug Overlay / Debug Page，需要同时观察框架模块链、资源依赖、UI / Entity / Network 状态、对象池和内存状态。

同时存在一个实质性运行时风险：`FLFrameworkLaunch.getModule()` 的语义是“不存在就创建”。如果调试面板直接用它探测模块是否存在，就会让诊断操作改变运行时状态，导致误判或隐藏问题。

## 目标

- 增加无副作用的模块探测能力，支持调试工具读取框架模块链而不创建模块。
- 新增 `RuntimeDiagnosticsModule`，统一输出可序列化的 `RuntimeDiagnosticsSnapshot`。
- 默认聚合 Framework、Asset、UI、Entity、Network、ObjectPool 和 Memory 状态。
- 为 UI、Entity、Network、ObjectPool 补齐模块级 `dumpDiagnosticsSnapshot()` 公共诊断快照。
- 保持 provider 失败隔离，单个采集器异常只进入 `issues`，不拖垮整个面板。
- 补齐文档、API 文档和回归测试，为后续 Cocos 示例工程接入可视化面板提供数据层。

## 范围

**涉及：**
- `FLFrameworkLaunch.tryGetModule()` / `hasModule()` / `dumpModuleDiagnosticsSnapshot()`。
- `src/diagnostics` 新增运行时诊断模块、provider、类型与内存采样。
- `UIModule`、`EntityModule`、`NetworkModule`、`FLObjectPoolModule` 的诊断快照接口。
- `fl-framework-core` 公开导出 `diagnostics` 命名空间和 `RuntimeDiagnosticsModule`。
- 回归测试、运行时诊断文档、项目 API / 模块地图、SKILL 索引。

**不涉及：**
- 本轮不直接实现 Cocos 可视化 UI 预制体。
- 不改变 `getModule()` 自动创建模块的既有兼容语义。
- 不做网络协议、资源生命周期或 UI 生命周期的大规模重构。
- 不引入浏览器不支持时的强制内存采样 polyfill。

## 验收标准

- [x] 诊断探测不会因读取状态创建业务模块。
- [x] `RuntimeDiagnosticsModule.captureSnapshot()` 能聚合框架、内存和默认模块 section。
- [x] 默认 provider 能在模块未初始化时返回“未初始化”区块，而不是创建模块。
- [x] 已创建的 UI / Entity / Network / ObjectPool 模块能输出稳定诊断快照。
- [x] Provider 抛错时进入 `issues`，不导致整次采集失败。
- [x] 新公共接口具备中文 JSDoc 并进入 API 文档。
- [x] 回归测试与 Cocos profile 构建通过。
