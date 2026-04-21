---
feature: cocos-runtime-diagnostics-debug-ui
created: 2026-04-21
optional_steps:
  - code_review
  - design_doc
---

## 任务清单

- [x] 补齐 change proposal / tasks / state，明确本轮只做 Cocos 示例诊断 UI 接入。
- [x] 探测 Cocos MCP 服务与 prefab 创建能力，优先使用 MCP 处理 `template-debug` prefab。
- [x] 新增 `TemplateDebugUICtrl`，通过 `RuntimeDiagnosticsModule.captureSnapshot()` 刷新运行态指标。
- [x] 新增 `template-debug.prefab` 与 `.meta`，保证可被 resources 加载。
- [x] 在 `template-config.ts` 增加 `TEMPLATE_DEBUG_UI_ID` 和 UIShowConfig。
- [x] 在 `register-template-ui-controllers.ts` 注册调试 UI 控制器。
- [x] 在 Home、FrameworkEntry 工具面板和快捷键中增加调试面板入口。
- [x] 更新示例工程集成校验脚本，覆盖新增 UI 资产和配置。
- [x] 执行代码审查记录，确认无阻断级风险。
- [x] 执行 `npm run check:cocos-template` 与 OSpec 校验，并更新 `verification.md`。
- [x] 归档 change，整理提交。

## 产出

- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/assets/resources/ui/template-debug.prefab`
- Cocos 示例 UI 配置、入口和集成校验更新
