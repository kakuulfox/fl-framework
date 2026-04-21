---
feature: framework-core-optimization-audit
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `framework-core-optimization-audit`
- 范围：框架本体优化方向审计、文档入口、验证记录。
- 不评审：Cocos 说明页视觉、预制体编辑、破坏性 API 重构。

## Review Checklist

- [x] 审计维度是否覆盖框架本体主链路。
- [x] 优化方向是否可拆成后续 change，而不是泛泛而谈。
- [x] 是否明确优先级、收益、风险和建议落地方式。
- [x] 是否避免在审计 change 中混入高风险运行时重构。
- [x] 是否有验证命令支撑当前结论。

## Findings

- [x] 当前框架主链路健康，完整 release profile 构建、adapter 检查、回归测试和 Cocos 模板门禁均通过。
- [x] 后续最高收益方向不是新增模块，而是 API 快照门禁、回归测试拆分、release profile 体积预算、运行时依赖治理和大模块内部拆分。
- [x] `tests/regression/index.ts`、`UIModule`、`FLAssetModule`、`FLAsyncTaskQueue` 是当前最明显的维护热点。
- [x] `core`/`cocos` profile 都包含 protobuf 与 MobX 相关代码，说明后续可评估 optional extensions/profile 拆分。
- [x] 默认入口仍绑定 Cocos 是兼容策略，不建议立即修改，应先做 API 快照和 ADR。
- [x] 本次仅新增审计文档与知识入口修正，没有混入运行时代码重构。

## Decision

- [x] 可以进入归档
