# Runtime Profiler 与移动日志控制台设计

## 设计目标

本 change 将“Profiler 面板”从 Cocos 示例 UI 上移为框架通用能力。框架负责产出可跨引擎消费的数据协议，Cocos 示例只负责渲染这些数据，后续 Unity、Godot 或项目侧原生桥接可按同一协议扩展。

## 分层

1. `base/FLLogger`
   - 保持原有 `setLogger()` 自定义 logger 能力。
   - 增加日志 sink 分发，只读观察日志，不替代 logger。
   - sink 异常不得影响真实日志输出。

2. `diagnostics/RuntimeProfilerModule`
   - 框架模块，随 `FLFrameworkLaunch.update()` 记录帧时间。
   - 内置日志环形缓冲，通过 `FLLogger.addLogSink()` 接入。
   - 聚合 `RuntimeDiagnosticsModule.captureSnapshot()` 和 `captureRuntimeMemorySnapshot()`。
   - 输出 `RuntimeProfilerSnapshot`，面向 UI、移动端控制台或后续远程上报。

3. Adapter / 示例 UI
   - Cocos bootstrap 默认创建 `RuntimeProfilerModule`，保证启动阶段日志可被捕获。
   - `template-profiler` 只展示 Profiler 快照摘要。
   - `template-debug` 增加日志页签，移动端可查看最近日志。

## 数据模型

`RuntimeProfilerSnapshot` 第一版包含：

- `frame`: 当前 FPS、平均 FPS、当前帧耗时、平均帧耗时、最大帧耗时、慢帧数量、采样数量。
- `memory`: 复用现有 `RuntimeMemorySnapshot`。
- `diagnostics`: 可选聚合 `RuntimeDiagnosticsSnapshot`。
- `logs`: 最近日志条目、各级别数量、错误数量。
- `settings`: 采样窗口、日志容量、慢帧阈值。

## 扩展方式

CPU/GPU/显存/设备信息不在核心里伪造。它们应通过后续 provider 或 adapter 桥接注入：

- Web/Cocos 可优先接 `performance.memory`、屏幕尺寸、设备像素比等。
- Native Cocos、Unity、Godot 可以通过宿主 bridge 提供 CPU/GPU/显存。
- 项目侧可把 Lua/脚本 VM、热更、业务协议指标注册为 diagnostics provider，再由 Profiler 面板展示。

## 兼容性

- `FLLogger.setLogger()` 保持原语义。
- 日志 sink 是旁路能力，不改变现有日志输出顺序和 logger 实现。
- `RuntimeDiagnosticsModule` 保持现有 API，Profiler 通过组合消费它。
- Cocos 示例 UI 变更只影响示例工程，不改变业务项目 UI 配置协议。
