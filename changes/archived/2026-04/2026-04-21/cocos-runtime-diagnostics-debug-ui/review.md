---
feature: cocos-runtime-diagnostics-debug-ui
status: complete
---

## 审查范围

- Cocos 示例工程新增 Debug Overlay UI。
- Home / 工具面板 / 快捷键入口。
- UI 配置、控制器注册与 prefab 资源。
- 示例工程集成校验脚本。

## 审查关注点

- 调试 UI 是否通过框架 UI 模块打开，而不是绕过 `UIModule` 直接挂节点。
- 诊断采集是否复用 `RuntimeDiagnosticsModule.captureSnapshot()`，避免重新散落读取模块内部状态。
- 打开调试面板是否会不必要地改变被观察对象的运行状态。
- Prefab 是否保持 Cocos 可解析、可加载。
- 新增入口是否不会破坏现有 Splash -> Home -> Guide 范例流程。

## Findings

- 未发现阻断级问题。

## 审查结论

- `TemplateDebugUICtrl` 通过 `TEMPLATE_DEBUG_UI_ID`、`TEMPLATE_UI_CONFIGS`、`component: "TemplateDebugUICtrl"` 和 `UIModule.openUICtrl()` 接入，未绕过框架 UI 流程直接挂节点。
- 诊断数据只通过 `RuntimeDiagnosticsModule.captureSnapshot()` 获取，示例 UI 没有重新散落访问 Asset/UI/Entity/Network/ObjectPool 内部实现。
- `template-debug` 使用 Overlay 层、mask、关闭策略和 `consumeInput`，但不强制 pause/freeze 底层，避免诊断面板改变被观察运行态。
- Home、HUD 工具面板与 `D` 快捷键均走同一个 UIID 打开，符合“启动框架 -> Splash -> Home -> Guide / Debug Overlay”的范例目标。
- MCP 在本轮执行时不可达，prefab 采用离线派生 fallback；已通过 JSON/BOM 检查和示例工程集成检查。

## 残留风险

- 需要在 Cocos Creator 编辑器中实际打开 `template-debug` 并按 `D` / Home 入口走一次运行态手测；当前命令行只能覆盖资源存在性、配置一致性、核心构建与脚本语法。
- 示例工程级 `tsc --noEmit` 仍受 Cocos 引擎声明和扩展源码既有类型问题影响，不能作为本 change 的独立门槛。
