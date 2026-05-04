# Red Dot Module

`red-dot` 模块提供框架级红点状态引擎。它不内置具体游戏业务规则，而是负责 key 管理、规则调度、dirty 刷新、父子聚合、状态订阅和通用触发源。

## 主要类型

- `RedDotModule`：红点模块入口。
- `RedDotKey`：红点节点对象 key。业务侧不应直接传裸字符串。
- `defineRedDotKey()`：创建单个红点 key。
- `defineRedDotTree()`：声明红点树，返回可补全的对象 key 树。
- `RedDotState`：红点状态，包含 `active`、`count`、`value`、`version` 和 `source`。
- `RedDotRule`：业务规则，返回 `boolean | number`。
- `RedDotScheduleOptions`：定时刷新配置。
- `RedDotFirstSeenOptions`：首次查看规则配置。

## 典型用法

```ts
const RedDots = defineRedDotTree("godmud2", {
    Main: {
        Task: {
            Daily: null,
            Achievement: null
        },
        Mail: null
    }
});

const redDot = FLFrameworkLaunch.getModule(RedDotModule);
redDot.registerTree(RedDots);

redDot.registerRule(RedDots.Main.Task.Daily, {
    id: "daily-reward",
    tags: ["task-data"],
    evaluate: () => taskSystem.getDailyRewardCount()
});

redDot.bind(RedDots.Main.Task, (state) => {
    taskButton.setRedDotVisible(state.active);
    taskButton.setRedDotCount(state.count);
});

redDot.markDirtyByTag("task-data");
redDot.flush();
```

## 刷新来源

- 数据变化：`markDirty(key)` 或 `markDirtyByTag(tag)`。
- 登录周期：规则声明 `refreshOnLogin: true` 后，通过 `notifyLogin()` 触发。
- 定时刷新：`registerSchedule()` 支持间隔刷新和本地每日时刻刷新。
- 服务端推送：`applyServerState(key, value)` 直接写入服务端红点状态。
- 首次查看：`registerFirstSeen()` 通过项目提供的 read/write hook 控制是否显示。

## 聚合策略

- `sum`：默认策略，父节点数量为自身和子节点数量之和。
- `any`：任意来源激活即可激活父节点，数量取第一个正数来源。
- `max`：数量取最大来源。
- `self`：只看节点自身规则或手动值，不聚合子节点。

## Key 约定

- 对外业务 API 使用 `RedDotKey` 对象，例如 `RedDots.Main.Mail`。
- `key.id` 是稳定调试 id，例如 `godmud2:Main.Mail`，可用于日志、诊断和服务端桥接。
- `resolveKey(id)` 是低层 escape hatch，只有已注册 key 才能解析。
