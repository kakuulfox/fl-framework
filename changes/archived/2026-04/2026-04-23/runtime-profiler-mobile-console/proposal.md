---
name: runtime-profiler-mobile-console
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - src/base
  - src/diagnostics
  - adapter/cocos
  - examples/cocos/cocos-start-template
  - tests/regression
  - docs
flags:
  - cross_module
  - architecture_change
  - public_api_change
  - complex_feature
  - multi_file_change
---

## 背景

当前 Cocos 示例里已经有 `RuntimeDiagnosticsModule` 驱动的运行诊断 Overlay，以及一个小型 `template-profiler` HUD。但它们仍然更像示例工程里的调试 UI：

- Profiler 指标由 Cocos 示例控制器临时计算，不能作为框架通用能力复用。
- 移动端无法可靠查看 `FLLogger` 输出，真机上定位问题仍依赖外部控制台或编辑器日志。
- `RuntimeDiagnosticsModule` 已能聚合框架、资源、UI、实体、网络、对象池和内存快照，但缺少持续采样、帧时间历史、慢帧统计、日志环形缓冲等面向运行时面板的产品化数据。
- 类似 Unity EasyPerformanceMonitor 的能力应由框架提供数据协议和聚合模块，各引擎 adapter 或项目侧再补充 CPU/GPU/设备等宿主特有指标。

## 项目上下文

**项目文档：**
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈: [docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**关联模块技能：**
- base 模块技能: [src/modules/base/SKILL.md](../../../../../src/modules/base/SKILL.md)
- diagnostics 模块技能: [src/modules/diagnostics/SKILL.md](../../../../../src/modules/diagnostics/SKILL.md)
- examples 模块技能: [examples/SKILL.md](../../../../../examples/SKILL.md)

**关联文档：**
- 运行时诊断模块: [docs/runtime-diagnostics-debug-module.zh-CN.md](../../../../../docs/runtime-diagnostics-debug-module.zh-CN.md)
- 运行时诊断 playbook: [docs/runtime-diagnostics-playbook.zh-CN.md](../../../../../docs/runtime-diagnostics-playbook.zh-CN.md)
- Cocos 启动模板接入审计: [docs/cocos-start-template-integration-audit.zh-CN.md](../../../../../docs/cocos-start-template-integration-audit.zh-CN.md)

## 目标

- 在框架核心层提供通用 `RuntimeProfilerModule`，负责帧时间采样、FPS/慢帧统计、内存摘要、诊断快照聚合和日志缓冲。
- 扩展 `FLLogger`，允许 Profiler 通过日志 sink 捕获运行时日志，同时不破坏项目自定义 logger。
- 让 Cocos 示例工程的 Profiler HUD 消费框架通用数据，而不是自己计算一套孤立指标。
- 在 Cocos Debug Overlay 中提供移动端可见的日志页签，支持最近日志查看、错误数量和清空能力。
- 通过测试和文档明确：CPU/GPU/显存等宿主特有指标由 adapter/provider 扩展，框架第一版只提供协议和通用采样闭环。

## 范围

**涉及：**
- `FLLogger` 增加只读日志分发 sink 能力。
- `src/diagnostics` 新增 Runtime Profiler 类型、模块与导出。
- `RuntimeProfilerModule` 支持帧采样、日志环形缓冲、快照捕获和配置项。
- Cocos bootstrap 默认创建 Profiler 模块，尽早捕获启动日志和帧数据。
- Cocos 示例 `template-profiler` 和 `template-debug` 接入新的 Profiler 快照与日志数据。
- 回归测试覆盖日志 sink、Profiler 帧采样、日志保留与快照结构。
- 文档、模块 `SKILL.md` 与索引同步更新。

**不涉及：**
- 不实现平台原生 CPU/GPU/显存采集桥接。
- 不实现远程日志上传、文件落盘或后台服务。
- 不替换 Cocos Creator 内置 profiler，也不承诺所有宿主都能拿到相同底层硬件指标。
- 不在本 change 内重做完整美术级 Profiler 皮肤，只保证示例 UI 能表达标准接入方式。

## 验收标准

- [ ] 框架公开入口可导入 `RuntimeProfilerModule` 与 `diagnostics` 下的 profiler 类型。
- [ ] `RuntimeProfilerModule.update()` 能记录帧历史，`captureSnapshot()` 返回 FPS、frame time、慢帧和内存摘要。
- [ ] `FLLogger` 支持注册/注销 sink，Profiler 可捕获 `debug/info/warn/error/group/groupEnd` 日志且不影响原 logger。
- [ ] Cocos 示例启动后默认创建 Profiler 模块，Profiler HUD 数据来自框架模块。
- [ ] Cocos Debug Overlay 有日志页签，移动端可直接查看最近日志和错误摘要。
- [ ] 回归测试与 Cocos template 集成检查通过。
- [ ] 文档、`SKILL.md`、`SKILL.index.json` 与实际实现一致。
