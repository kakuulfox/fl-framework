---
title: Runtime Profiler Control Plane 与持续增长规则设计
status: active
created: 2026-04-23
---

## 设计原则

- 核心协议先行：控制项、阈值、趋势证据由 `RuntimeProfilerModule` 输出，Cocos/Godot 只负责渲染。
- 采样诚实：宿主没有提供的数据保持 `undefined` 或 notes，不为了面板完整而伪造。
- 趋势可解释：每个持续增长告警必须包含 baseline、current、delta、sampleCount 和 windowMs，方便商业项目定位泄漏。
- 移动端可消费：控制面板仍用 `entries`、`lines`、`visuals`、`actions`，避免依赖复杂编辑器控件。

## 控制面板协议

新增：

- `RuntimeProfilerControlValue`：控制项值类型。
- `RuntimeProfilerControlItem`：单个配置项，包含 key、label、value、defaultValue、type、unit、editable、description。
- `RuntimeProfilerControlSnapshot`：当前 profiler 控制面板快照，包含采集时间、配置项、actions 和规则阈值摘要。

`RuntimeProfilerModule.captureControlSnapshot()` 可以被 runtime UI、调试面板或远程诊断客户端单独读取；`captureInspectorSnapshot()` 会把它作为 `controls` panel 输出。

## 趋势采样

`RuntimeProfilerTrendSample` 扩展为统一运行态趋势点：

- memory：used/js/gpu/texture/buffer。
- resources：resourceCount、resourceSizeBytes、resourceGpuMemoryBytes。
- runtime：activeUiCount、activeEntityCount、activeObjectPoolCount。
- issues/logs：networkIssueCount、diagnosticsIssueCount、warnLogCount、errorLogCount。

趋势点由同一次 snapshot 的 memory/render/resource/diagnostics/log 汇总生成，保证 UI 和规则读取同一套事实。

## 持续增长规则

新增持续增长规则使用 trend window 的首尾值，不替代已有单次增长规则：

- `memory.sustained_growth`
- `resources.sustained_count_growth`
- `resources.sustained_cpu_memory_growth`
- `resources.sustained_gpu_memory_growth`
- `ui.sustained_active_growth`
- `entity.sustained_active_growth`
- `object_pool.sustained_active_growth`

规则输出 `RuntimeProfilerRuleTrendEvidence`，UI 可直接显示 trend detail，也可用于后续远程上报。

## 风险与边界

- Cocos/Godot adapter 的具体 GPU/CPU breakdown 能力不同，核心只定义字段，不强制每个 adapter 都采满。
- 运行时切换控制项的交互命令需要后续 UI/远程控制模块承接；本轮先保证读取和展示协议稳定。
- 持续增长规则依赖 `maxTrendSamples` 和采样频率，release 构建默认仍由项目侧显式开启。