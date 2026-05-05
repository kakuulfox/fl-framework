---
name: red-dot
title: "fl-framework red-dot 模块"
tags: ["module", "red-dot", "ui", "runtime"]
---

# red-dot 模块

> 层级：第 3 层，业务运行时模块文档
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- 项目：fl-framework
- 模块名：red-dot
- 路径：`src/red-dot`
- API 文档：[docs/api/module-red-dot.md](../../../docs/api/module-red-dot.md)

## 主要职责

- 提供框架级红点状态引擎，统一管理任务、邮件、活动、背包、功能开启、登录周期、每日刷新和服务端推送等来源。
- 通过 `RedDotKey` 和 `defineRedDotTree()` 使用对象 key，避免业务侧裸字符串冲突。
- 通过 dirty 队列局部刷新，状态变化后只向父链传播，避免全树扫描。
- 支持规则回调、数据标签刷新、登录刷新、定时刷新、直接状态写入和首次查看规则。
- 通过 `bind()` 给 UI 层提供红点显示、数量和诊断状态。
- 规则异常会保留到 `RedDotState.error`，便于线上调试。

## 使用约定

- 项目侧集中声明红点树，例如 `const RedDots = defineRedDotTree("godmud2", { Main: { Task: { Daily: null } } })`。
- 业务代码传 `RedDots.Main.Task.Daily` 这样的对象 key，不直接手写 `"Main.Task.Daily"`。
- 每条规则应有稳定 `id`，方便日志、移除和调试。
- 规则只读取业务数据并返回 `boolean | number`，不要在规则中修改业务状态、发网络请求或操作 UI。
- 数据变化通过 `markDirty(key)` 或 `markDirtyByTag(tag)` 触发，不要做全量刷新。
- UI 使用 `bind(key, listener)`，不要每帧轮询红点状态。
- 服务端协议可使用 `key.id`，进入框架时通过 `resolveKey(id)` 转换成对象 key。

## 性能约束

- dirty 刷新只重算 dirty 节点，节点变化后向父链传播。
- tag 刷新只标记关联规则所在节点。
- 父节点聚合只遍历直接子节点，不主动扫描整棵树。
- `flush()` 有安全上限，规则不应在计算中无限追加 dirty。
- 定时刷新应只标脏必要节点，不应每天零点刷新全树。

## 测试要求

- 覆盖对象 key、重复 key 拒绝、父子聚合、dirty 标签刷新、登录刷新、定时刷新、首次查看、服务端状态写入。
- 覆盖状态未变化时不重复通知，规则异常时 `error/source` 保留。
- 覆盖 `resolveKey()` 对服务器协议和 GM 工具的桥接。
- 新增公开 API 时同步更新 JSDoc、API 文档、回归测试和导出检查。

## 大型项目成熟度

当前模块已经具备大型项目红点运行时核心能力。项目侧还应配套红点注册清单校验、调试面板、服务端 key 映射约定，以及极端 dirty 峰值下的业务侧分批刷新策略。
