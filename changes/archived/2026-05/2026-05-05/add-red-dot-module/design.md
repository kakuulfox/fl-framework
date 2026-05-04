---
feature: add-red-dot-module
created: 2026-05-05
---

# 设计说明

## 设计目标

红点系统的框架边界是“状态引擎”，不是“业务规则库”。框架负责 key 治理、dirty 调度、规则求值、父子聚合和订阅通知；业务负责读取任务、邮件、活动、背包等真实数据并返回红点值。

## Key 设计

业务侧通过 `defineRedDotTree(namespace, schema)` 集中声明红点树。返回对象中的每个节点都是 `RedDotKey`，因此可直接用于 `registerRule()`、`markDirty()`、`bind()` 等 API。

```ts
const RedDots = defineRedDotTree("godmud2", {
    Main: {
        Task: {
            Daily: null
        },
        Mail: null
    }
});
```

框架内部仍使用 `key.id` 作为稳定索引，例如 `godmud2:Main.Task.Daily`，用于 Map 查找、日志、诊断和服务端桥接。这样既避免业务侧裸字符串，也保留可序列化 id。

## 刷新模型

- 规则注册后只把目标节点加入 dirty 队列。
- `markDirty()` 或 `markDirtyByTag()` 只标记受影响节点。
- `flush()` 只求值 dirty 节点；若状态变化，则向父链传播。
- 订阅只在节点状态变化后通知。

## 触发来源

- 数据变化：`markDirty(key)` / `markDirtyByTag(tag)`
- 登录周期：`refreshOnLogin` + `notifyLogin()`
- 定时刷新：`registerSchedule()`
- 服务端推送：`applyServerState()`
- 首次查看：`registerFirstSeen()`，由项目提供 read/write hook，可接入 `StorageModule`

## 聚合模型

节点默认 `sum` 聚合。可通过 `registerNode(key, { aggregate })` 调整：

- `sum`：自身与子节点数量求和
- `any`：任意来源激活即可激活
- `max`：取最大数量
- `self`：只看自身，不聚合子节点
