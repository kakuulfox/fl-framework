---
feature: runtime-profiler-diagnostic-bundle
created: 2026-04-24
status: passed
---

## Review 范围

- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `adapter/cocos/diagnostics/cocos-runtime-profiler-sampler.ts`
- `tests/regression/index.ts`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `src/modules/diagnostics/SKILL.md`
- `SKILL.index.json`

## Findings

- 未发现阻塞性问题。

## 检查结论

- 新增 API 是追加式能力，不破坏现有 `captureSnapshot()`、`captureInspectorSnapshot()`、`exportInspectorText()`、`copyReport` 和 controls 协议。
- `copyBundle` 和 `copyReport` 并存：前者用于 JSON 现场包，后者用于轻量文本报告。
- 环境信息通过 `IRuntimeProfilerHostAdapter.captureEnvironmentInfo()` 注入，核心层只做 fallback 和合并，不写死 Cocos/Godot/Unity 假设。
- metadata 只接受 string/number/boolean/null，且过滤非有限数字；tags 去重并 trim。
- Cocos adapter 只读取公开可见字段，取不到的字段保持为空，不伪造设备或 GPU 指标。

## 残余风险

- 真机侧文件落盘、剪贴板、上传、压缩和隐私弹窗未在本轮实现；这些属于 UI/平台集成层。
- Android/iOS 原生内存、温度、电量、设备型号仍需要后续宿主 adapter 或业务 provider 补充。

## Decision

- 可以进入验证 / 归档流程。