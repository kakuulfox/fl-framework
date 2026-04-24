---
name: runtime-profiler-diagnostic-bundle
status: archived
created: 2026-04-24T00:00:00.000Z
affects:
  - src/diagnostics
  - adapter/cocos/diagnostics
  - tests/regression
  - docs/runtime-profiler-mobile-console.zh-CN.md
  - src/modules/diagnostics/SKILL.md
flags:
  - multi_file_change
optional_steps:
  - code_review
---

## 背景

当前 profiler 已经具备帧采样、渲染统计、内存、日志、timeline、资源归因、inspector panel 和 controls panel，但真机/玩家现场问题仍缺一个稳定的“问题现场包”协议。

商业项目需要的不只是屏幕上能看，还要能把当前运行状态打包给 QA、远程日志、客服反馈或自动化压测。这个能力必须放在框架核心层，而不是 Cocos 示例 UI 里，否则后续 Godot/Unity 接入会重复造一遍。

## 目标

- 在 `RuntimeProfilerModule` 中提供跨引擎 `createDiagnosticBundle()`，一次性输出 inspector、report、controls、环境信息、标签和元数据。
- 提供 `exportDiagnosticBundleJson()`，让移动端、远程上报、玩家反馈和自动化测试可以直接拿到 JSON 字符串。
- 扩展 `IRuntimeProfilerHostAdapter`，允许 Cocos/Godot/Unity adapter 提供宿主环境信息，例如 engine、platform、renderer、vendor、gfxAPI、userAgent 等。
- Cocos adapter 先实现基础环境采样，为后续 Godot adapter 提供同一契约范例。
- 新增内置 action `copyBundle`，让 inspector action protocol 能表达“复制/上传完整诊断包”。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `adapter/cocos/diagnostics/cocos-runtime-profiler-sampler.ts`
- `tests/regression/index.ts`
- profiler 文档和技能索引

**不涉及：**
- 不实现真实网络上传服务。
- 不改 Cocos prefab 或 UI 排版。
- 不加入平台私有 SDK，例如 Android/iOS 原生内存、温度、电量等；这些留给后续 adapter/provider 扩展。

## 验收标准

- [ ] 核心层公开 `RuntimeProfilerDiagnosticBundle` / `RuntimeProfilerDiagnosticBundleOptions` / `RuntimeProfilerEnvironmentInfo` 类型。
- [ ] `RuntimeProfilerModule.createDiagnosticBundle()` 返回稳定 schema version、bundle id、环境信息、controls、inspector、report 和文本摘要。
- [ ] `RuntimeProfilerModule.exportDiagnosticBundleJson()` 返回可解析 JSON，且包含脱敏后的日志内容。
- [ ] `copyBundle` action 能通过 `executeInspectorAction()` 返回 JSON 文本和 bundle 对象。
- [ ] Cocos `CocosRuntimeProfilerRenderSampler` 实现 `captureEnvironmentInfo()`。
- [ ] 回归测试覆盖 bundle 生成、JSON 导出、host 环境采样和 action 执行。
- [ ] 文档说明该 bundle 是 Cocos/Godot/Unity 共享的 profiler 现场包协议。
