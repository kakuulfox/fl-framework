---
feature: add-red-dot-module
created: 2026-05-05
status: pending_review
---

## 评审范围

- Change: `add-red-dot-module`
- 影响范围：`src/red-dot`、核心导出、回归测试、文档和 OSpec 记录

## Review Checklist

- [x] 红点 key API 避免业务侧裸字符串注册。
- [x] 刷新路径避免全树扫描。
- [x] 规则异常不会破坏模块状态。
- [x] 公开 API 文档和模块技能文档同步。
- [x] 验证项覆盖主要风险。

## Findings

- 暂无。

## Decision

- [x] 可以进入验证流程。
