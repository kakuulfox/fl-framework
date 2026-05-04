---
feature: add-red-dot-module
created: 2026-05-05
---

# API 变更

## 新增导出

根入口新增：

- `redDot` 命名空间
- `RedDotModule`

`redDot` 命名空间新增：

- `RedDotModule`
- `RedDotKey`
- `RedDotTreeSchema`
- `RedDotTree`
- `defineRedDotKey`
- `defineRedDotTree`
- `isRedDotKey`
- `collectRedDotKeys`
- `RedDotState`
- `RedDotRule`
- `RedDotScheduleOptions`
- `RedDotFirstSeenOptions`

## 典型调用

```ts
const RedDots = defineRedDotTree("godmud2", {
    Main: {
        Task: {
            Daily: null
        }
    }
});

const redDot = FLFrameworkLaunch.getModule(RedDotModule);
redDot.registerTree(RedDots);
redDot.registerRule(RedDots.Main.Task.Daily, {
    tags: ["task-data"],
    evaluate: () => taskSystem.hasReward()
});
```

## 兼容性

这是新增模块和新增导出，不修改既有模块行为。项目可以按需接入，不影响现有 UI、storage、network、task 等 API。

## 低层 escape hatch

`resolveKey(id)` 仅解析已注册 key，用于调试、诊断或服务端下发 id 的桥接。不建议业务侧日常代码直接写裸字符串 id。
