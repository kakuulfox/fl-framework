# ADR: Runtime Profiler 作为框架通用模块

## 状态

Accepted，2026-04-21。

## 背景

用户希望运行时可视化能力类似 Unity EasyPerformanceMonitor：能在移动端查看性能、日志、框架状态、资源依赖和内存摘要。此前 Cocos 示例中的 Profiler HUD 更像示例 UI 自己计算的数据，不能复用到 Unity、Godot 或项目自定义调试面板。

## 决策

新增 `RuntimeProfilerModule`，放在 `src/diagnostics`，作为框架通用模块而不是 Cocos 示例私有逻辑。

- `FLLogger` 增加 `IFLLogSink` 旁路分发，Profiler 可捕获日志，但不替换业务自定义 logger。
- `RuntimeProfilerModule` 负责帧采样、慢帧统计、日志环形缓冲、内存摘要和可选 `RuntimeDiagnosticsModule` 快照聚合。
- Cocos bootstrap 默认创建 Profiler 模块，示例 HUD 和 Debug Overlay 只消费公开快照。
- CPU/GPU/显存/设备温度等宿主特有数据不在核心模块伪造，后续由 adapter 或 provider 扩展。

## 影响

- 框架公开 API 增加 `RuntimeProfilerModule`、Profiler 类型和 logger sink 类型。
- Cocos 示例可以作为标准范例展示“启动框架 -> Profiler HUD -> Debug Overlay -> 移动日志页”。
- 核心模块保持跨引擎，不引入 Cocos、Unity 或 Godot 依赖。

## 备选方案

- 只在 Cocos 示例中增强 HUD：实现最快，但无法成为跨引擎框架能力。
- 让 `RuntimeDiagnosticsModule` 同时负责持续采样：会混淆一次性结构快照与长生命周期采样缓存的边界。

## 后续

- adapter/provider 扩展设备、CPU、GPU、显存和脚本 VM 指标。
- Cocos 示例可继续打磨视觉皮肤和真机触控体验。