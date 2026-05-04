---
feature: add-red-dot-module
created: 2026-05-05
status: accepted
---

# ADR：红点 key 使用对象而不是裸字符串

## 背景

红点节点数量多、来源多、生命周期长。若业务侧直接使用裸字符串注册和刷新，容易出现拼写错误、重复 key、重构不可追踪和模块间冲突。

## 决策

采用 `RedDotKey` 对象作为公开 API 的 key 参数，并通过 `defineRedDotTree()` 集中声明红点树。框架内部继续维护稳定字符串 id，用于索引、调试和序列化桥接。

## 结果

- 业务代码获得 TypeScript 补全和更清晰的引用关系。
- 注册重复 key/tree 时可以在启动阶段报错。
- 服务端推送和日志仍可使用稳定 `key.id`。
- 需要服务端 id 桥接时，通过 `resolveKey(id)` 在已注册 key 集合中解析。

## 取舍

- 对象 key 比裸字符串稍多一次声明成本，但换来长期维护安全性。
- 不使用 `Symbol` 作为主 key，因为红点需要日志、诊断、服务端桥接和配置可读性。
