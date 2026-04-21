---
feature: cocos-runtime-diagnostics-debug-ui
created: 2026-04-21
status: verified
optional_steps:
  - code_review
  - design_doc
passed_optional_steps:
  - code_review
  - design_doc
---

## 验证计划

- [x] `npm run check:cocos-template`
- [x] `npm run build-script:cocos`
- [x] `template-debug-ui-ctrl.ts` TypeScript `transpileModule` 语法检查
- [x] `template-debug.prefab` / `.meta` JSON 解析与 BOM 检查
- [x] `ospec verify changes/active/cocos-runtime-diagnostics-debug-ui`
- [x] `ospec archive changes/active/cocos-runtime-diagnostics-debug-ui --check`

## MCP 记录

- 2026-04-21 尝试访问 `http://127.0.0.1:3000/health`，失败：无法连接到远程服务器。
- 2026-04-21 尝试向 `http://127.0.0.1:3000/mcp` 发送 JSON-RPC `tools/list`，失败：Unable to connect to the remote server。
- 因本轮执行时 MCP HTTP 服务不可达，`template-debug.prefab` 走 `cocos-prefab-creator` 允许的离线 fallback：从现有 `template-overlay.prefab` 派生最小可加载 prefab，并由 `TemplateDebugUICtrl` 在运行时按 UI 框架配置补齐节点结构。
- 生成后已检查 `template-debug.prefab` 与 `.meta` 无 BOM 且 JSON 可解析。

## 结果

- `npm run check:cocos-template`：通过。
- `npm run build-script:cocos`：通过；包含接口 JSDoc、适配器导出、乱码扫描、JS/DTS 构建、API 文档生成与回归测试。日志中出现的异常栈属于回归测试刻意覆盖的失败场景，命令退出码为 0。
- `template-debug-ui-ctrl.ts` 语法转译：通过。
- `npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit`：未作为通过门槛；该命令被 Cocos Creator 3.8.7 引擎声明、示例工程扩展源码和本地 d.ts 的既有类型问题阻断，未发现新增控制器语法错误。
