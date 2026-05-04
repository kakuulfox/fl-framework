---
feature: add-guide-module
created: 2026-05-05
status: pending_review
---

## 评审范围

- Change: `add-guide-module`
- 影响范围：`src/guide`、核心导出、回归测试、文档和 OSpec 记录

## Review Checklist

- [x] 引导 key API 避免业务侧裸字符串注册。
- [x] 引导运行时不侵入 UI、战斗、剧情等业务模块。
- [x] action 执行失败不会遗留运行态和锁。
- [x] progress adapter 不强绑定具体存储实现。
- [x] 公开 API 文档和模块技能文档同步。

## Findings

- 暂无。

## Decision

- [x] 可以进入验证流程。
