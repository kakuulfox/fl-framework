# Red Dot Module

`red-dot` 模块提供框架级红点状态引擎。它不写具体游戏业务规则，也不直接操作 UI 节点，而是负责 key 管理、规则调度、dirty 刷新、父子聚合、状态订阅、登录刷新、定时刷新、首次查看和服务端状态写入。项目侧只需要把业务数据变更转换为 `markDirty()` 或 `markDirtyByTag()`，UI 通过 `bind()` 订阅状态。

## 适用场景

- 数据型红点：任务可领奖、背包有新道具、邮件未读、活动奖励可领。
- 登录型红点：每次登录提醒、登录后重新计算活动入口。
- 定时型红点：每日零点刷新、每隔一段时间刷新体力或免费抽奖。
- 首次查看红点：功能首次开启、首次进入页签、首次获得某系统。
- 服务端红点：服务器直接推送某入口是否显示或显示数量。
- 聚合型红点：主界面入口聚合多个子系统红点。

## 核心概念

- `RedDotKey`：对象 key，业务代码应传对象，不手写裸字符串。
- `RedDotState`：节点状态，包含 `active`、`count`、`value`、`source`、`version`、`error`。
- `RedDotRule`：业务规则，读取项目数据并返回 `boolean | number`。
- `dirty`：需要重新计算的节点集合。模块只重算 dirty 节点，并向父链传播。
- `aggregate`：父子聚合策略，支持 `sum`、`any`、`max`、`self`。
- `schedule`：周期或每日时间点刷新。
- `firstSeen`：首次查看规则，读写由项目传入，通常接 `StorageModule`。

## Key 声明

建议把红点树和 UI/功能层级对齐。

```ts
import { defineRedDotTree } from "fl-framework";

export const RedDots = defineRedDotTree("godmud2", {
    Main: {
        Task: {
            Daily: null,
            Achievement: null
        },
        Mail: null,
        Activity: {
            SevenDay: null,
            Boss: null
        },
        Bag: {
            NewItem: null
        }
    }
});
```

约定：

- UI、业务、服务器桥接都传 `RedDots.Main.Task.Daily` 这类对象 key。
- `key.id` 形如 `godmud2:Main.Task.Daily`，可用于日志和服务端协议映射。
- `resolveKey(id)` 只解析已注册 key，适合网络消息或 GM 命令进入框架。

## 初始化

```ts
import { FLFrameworkLaunch, RedDotModule } from "fl-framework";
import { RedDots } from "./red-dot-keys";

const redDot = FLFrameworkLaunch.getModule(RedDotModule);

redDot.registerTree(RedDots);
redDot.registerNode(RedDots.Main.Task, { aggregate: "sum" });
redDot.registerNode(RedDots.Main.Activity, { aggregate: "any" });
```

`registerTree()` 会注册整棵 key 树，并自动建立父子关系。未显式配置的节点默认使用 `sum` 聚合。

## UI 绑定

```ts
const unbindTask = redDot.bind(RedDots.Main.Task, (state) => {
    taskButton.setRedDotVisible(state.active);
    taskButton.setRedDotCount(state.count);
});

const unbindMail = redDot.bind(RedDots.Main.Mail, (state) => {
    mailButton.setRedDotVisible(state.active);
});
```

listener 只在状态实际变化时收到通知。这里的状态变化包含 `active/count/error` 这类显示语义变化，也包含 `value/source` 这类诊断字段变化；但诊断字段变化不会继续向父链传播，避免大型红点树产生无意义的级联刷新。`emitImmediately` 默认为 `true`，可让 UI 初始化时立刻拿到当前状态。

## 数据型规则

规则应只读取业务数据并返回结果，不要在规则里修改业务状态。

```ts
redDot.registerRule(RedDots.Main.Task.Daily, {
    id: "daily-reward",
    tags: ["task"],
    evaluate: () => taskSystem.getClaimableDailyRewardCount()
});

redDot.registerRule(RedDots.Main.Bag.NewItem, {
    id: "new-item",
    tags: ["bag"],
    evaluate: () => bagSystem.getNewItemCount()
});

taskSystem.on("task.changed", () => {
    redDot.markDirtyByTag("task");
});

bagSystem.on("item.changed", () => {
    redDot.markDirtyByTag("bag");
});
```

如果只知道具体节点，可以直接调用：

```ts
redDot.markDirty(RedDots.Main.Mail);
redDot.flush();
```

`update()` 每帧会自动 `flush()`，但在打开界面前需要立即刷新时可以手动调用 `flush()`。

## 服务端红点

服务端可以直接写入节点状态。

```ts
network.on("redDot.push", (message) => {
    const key = redDot.resolveKey(message.keyId);
    if (!key) {
        return;
    }
    redDot.applyServerState(key, message.count);
});
```

建议服务端协议使用 `key.id`，项目侧统一通过 `resolveKey()` 转成对象 key。这样既能兼容服务端字符串协议，又不会让业务代码散落裸字符串。

## 登录刷新

适合每次登录都重新计算的规则。

```ts
redDot.registerRule(RedDots.Main.Activity.SevenDay, {
    id: "login-refresh",
    tags: ["activity"],
    refreshOnLogin: true,
    evaluate: () => activitySystem.hasLoginReward()
});

loginSystem.on("login.complete", () => {
    redDot.notifyLogin();
});
```

## 每日和周期刷新

```ts
redDot.registerSchedule({
    id: "daily-reset",
    keys: [RedDots.Main.Task.Daily, RedDots.Main.Activity.SevenDay],
    dailyAt: { hour: 0, minute: 0, second: 0 }
});

redDot.registerSchedule({
    id: "free-draw",
    keys: [RedDots.Main.Activity.Boss],
    intervalSeconds: 60
});
```

`update(elapseSeconds, realElapseSec)` 会推进 schedule。每日刷新使用 `setNowProvider()` 提供的时间，测试和服务器校时可替换时间源。

## 首次查看红点

首次查看适合功能开启、首次进入页签、首次获得系统入口。读写函数由项目提供，通常接 `StorageModule`。

```ts
const firstMail = redDot.registerFirstSeen(RedDots.Main.Mail, {
    tags: ["feature-open"],
    refreshOnLogin: true,
    readSeen: () => storage.getBoolean("feature.mail.seen", false, StorageScopeType.Character),
    writeSeen: (seen) => storage.setBoolean("feature.mail.seen", seen, StorageScopeType.Character)
});

mailPanel.on("open", () => {
    firstMail.markSeen();
});
```

账号级、角色级、全局级选择建议：

- 功能入口是否看过：通常角色级。
- 账号级公告或通用系统提示：账号级。
- 单机本地设置类提示：全局或存档级。
- 与服务器强绑定的活动提示：以服务器状态为准，本地只做缓存。

## 聚合策略

```ts
redDot.registerNode(RedDots.Main.Task, { aggregate: "sum" });
redDot.registerNode(RedDots.Main.Activity, { aggregate: "any" });
redDot.registerNode(RedDots.Main.Bag, { aggregate: "max" });
```

- `sum`：默认策略，父节点数量为自身和子节点数量之和。
- `any`：任意来源激活即可激活父节点，数量取第一个正数来源。
- `max`：数量取最大来源，适合多个页签互斥显示最高优先级数量。
- `self`：只看自身规则和手动值，不聚合子节点。

## 错误与诊断

规则抛错时，模块会把该规则结果视为 false，并在节点状态中保留 `error`，`source` 为 `rule-error`。这样 UI 可以选择隐藏红点，但调试面板仍能看到问题。

```ts
redDot.bind(RedDots.Main.Activity, (state) => {
    if (state.error) {
        redDotDebugPanel.report(state.id, state.error);
    }
});
```

`source` 会标记当前状态来源，例如 `init`、`empty`、`manual`、`rule`、`children`、`server` 或 `rule-error`。当数量不变但来源发生变化时，本节点订阅者也会收到通知，方便调试面板、线上诊断和 GM 工具准确展示红点来源。

## 大型项目建议

- 所有 key 集中声明，禁止在业务层散落字符串。
- 每条规则必须有稳定 `id`，便于日志和移除。
- 数据变化用 tag 驱动，例如 `task`、`bag`、`mail`、`activity`，避免全量刷新。
- 规则保持纯计算，不做网络请求、不改数据、不打开 UI。
- UI 只订阅需要的节点，不在每帧主动轮询。
- 服务器推送只写叶子或明确节点，父节点交给聚合。
- 定时刷新只标脏必要节点，不把每日零点做成全树刷新。
- 线上调试面板至少展示 `id`、`active`、`count`、`source`、`error`、`version`。

## 当前能力自检

`red-dot` 模块已经具备支撑大型项目的核心能力：对象 key、父子树、局部 dirty 刷新、tag 刷新、登录刷新、定时刷新、首次查看、服务端状态写入、父子聚合、错误保留和状态订阅。它的设计重点是把复杂业务规则留在项目侧，把刷新调度和 UI 状态传播放在框架侧。

仍建议项目侧补齐：

- 红点配置或注册清单校验工具，用于发现重复 id、无效 key 和无人监听的关键红点。
- 红点调试面板，用于查看节点树、规则来源、错误和最后刷新来源。
- 服务端 key 映射约定，避免协议字符串和客户端 key 树漂移。
- 对极大规模红点树，如果单帧 dirty 数量可能非常高，可在项目层做分批 `markDirtyByTag()` 或按系统分阶段刷新。
