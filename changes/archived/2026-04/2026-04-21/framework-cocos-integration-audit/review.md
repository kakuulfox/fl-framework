---
feature: framework-cocos-integration-audit
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `framework-cocos-integration-audit`
- 范围：框架本体、Cocos adapter、Cocos 示例接入链路。
- 不评审：说明页视觉效果、新业务页面设计、fresh clone 环境准备。

## Review Checklist

- [x] 检测范围是否覆盖框架本体和 Cocos 接入主链路。
- [x] 如果存在代码改动，是否优先修复框架/adapter/接入协议，而不是示例表层绕路。
- [x] 是否有足够回归测试或验证命令支撑结论。
- [x] 是否明确区分 Cocos Creator 声明/缓存噪音与真实框架接入问题。
- [x] 是否更新了必要文档和技能索引。

## Findings

- [x] 新增 `scripts/check-cocos-start-template-integration.js` 后，Cocos 示例接入不再只依赖人工截图检查；它会门禁 import-map、本地包产物哈希、启动入口、UI 注册、Procedure、prefab 资源和生成目录索引。
- [x] `framework-entry.ts` 当前仍按 `install runtime services -> bootstrap -> initialize procedures -> start TemplateBootProcedure` 的框架流程运行，没有绕过 UI 框架直接挂业务界面。
- [x] `template-config.ts` 当前维护 Page、Popup、Overlay、Toast、Guide 等 UIID 到 prefab/component 的统一配置，符合框架 UI 接入范例。
- [x] `libs/fl-framework` 与根 `dist` 产物一致，`import-map.json` 指向本地包入口，Cocos 项目设置启用 `project://import-map.json`。
- [x] `library/`、`temp/`、`node_modules/` 未被根仓库跟踪，示例工程内部 `.git` 已移除，目录形态符合根仓库管理预期。

## Decision

- [x] 无需补充框架本体或 Cocos adapter 修复。
- [x] 可以进入归档。
