---
feature: runtime-profiler-panel-driven-debug-ui
created: 2026-04-23
status: passed
optional_steps:
  - code_review
passed_optional_steps:
  - code_review
---

## 验证命令

- [x] `npm run check:cocos-template`
  - 结果：通过，Cocos start template integration check passed。
- [x] `ospec index build .`
  - 结果：通过，`SKILL.index.json` 已刷新。
- [x] `ospec verify changes/active/runtime-profiler-panel-driven-debug-ui`
  - 结果：通过；在回填勾选前只提示 checklist warning，补齐文档后可进入归档检查。

## 验收对照

- [x] 左侧导航默认由 inspector panels 生成，且不再依赖固定 panel 列表维护 profiler 导航。
- [x] `history` 合成页仍可访问，顺序稳定，且不会破坏 panel 选择逻辑。
- [x] snapshot 变化后仍能自动回退到有效 topic，详情区不出现空白或失效引用。
- [x] 搜索提示、toolbar、日志切换和图表可视化仍能围绕当前 selected panel 工作。
- [x] 示例工程技能文档和索引已同步。

## 结果

- [x] 可以进入归档检查
