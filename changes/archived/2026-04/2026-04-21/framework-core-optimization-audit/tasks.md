---
feature: framework-core-optimization-audit
created: 2026-04-21
optional_steps:
  - code_review
  - design_doc
---

## 任务清单

- [x] 梳理现有框架知识库：项目文档、模块地图、历史缺口台账、设计文档和最近归档 change。
- [x] 统计源码与测试热点：文件规模、模块分布、公共导出、TODO/FIXME、回归用例覆盖信号。
- [x] 运行核心门禁：adapter 导出、回归测试、必要构建或静态检查。
- [x] 审计架构/API：核心运行时、模块生命周期、多引擎 adapter、公共导出治理。
- [x] 审计模块实现：asset、ui、network、procedure、task、localization 等高价值模块的后续优化方向。
- [x] 审计工程化：构建脚本、发布产物、文档/API 生成、示例接入门禁。
- [x] 产出优化方向文档，并按优先级/收益/风险/落地方式分组。
- [x] 更新必要 `SKILL.md` / 文档索引并重建 `SKILL.index.json`。
- [x] 完成 code review 与 design_doc 可选步骤记录。
- [x] 执行 OSpec 验证并更新 `verification.md`、`review.md`。

## 产出

- 新增 `docs/framework-core-optimization-audit-2026-04-21.zh-CN.md`。
- 更新根 `SKILL.md`、`docs/SKILL.md`、`src/SKILL.md`、`tests/SKILL.md`。
- 重建 `SKILL.index.json`。
