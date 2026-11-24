# Guide Module

`guide` 模块提供框架级引导运行时内核。它不绑定具体 UI、遮罩、镜头、剧情资源或引擎节点，而是负责 key 管理、流程编排、步骤推进、动作调度、事件等待、锁生命周期、状态订阅、进度协议和配表入口。项目侧通过 `GuideHostAdapter` 接入表现，通过 `GuideProgressAdapter` 接入持久化。

## 适用场景

- 新手点击引导：高亮按钮、等待点击、完成后进入下一步。
- 对话引导：弹出剧情对白、等待玩家确认或剧情事件。
- 剧情引导：串行动作、时间线、镜头移动、角色表现和 UI 展示。
- 战斗引导：临时锁输入、锁战斗操作、等待技能释放或回合状态。
- 功能开启引导：按账号、角色、等级、主线进度、功能开关判断是否触发。
- 配表式引导：策划配置 flow/step/action/condition，由项目侧 condition resolver 和 host adapter 解释执行。

## 核心概念

- `GuideKey`：对象 key，业务代码应传对象，不手写裸字符串。`key.id` 只用于日志、存档和诊断。
- `GuideFlow`：完整引导流程，包含优先级、触发事件、进入条件、步骤列表和是否可重复。
- `GuideStep`：单个步骤，包含进入条件、完成条件、等待事件、动作列表和锁。
- `GuideAction`：表现动作描述，如 `dialog`、`spotlight`、`camera.move`、`timeline.play`。模块只调度，具体表现由 host adapter 执行。
- `GuideHostAdapter`：项目表现层适配器，负责执行动作、申请锁、处理 flow/step 生命周期。
- `GuideProgressAdapter`：进度读写协议，通常接 `StorageModule` 的账号级、角色级或服务器进度。
- `GuideState`：当前运行状态，UI 调试面板、测试工具或项目日志可通过 `bind()` 订阅。

## Key 声明

建议每个项目集中声明引导树，避免多人开发时 key 冲突。

```ts
import { defineGuideTree } from "fl-framework";

export const Guides = defineGuideTree("godmud2", {
    Main: {
        FirstLogin: {
            Dialog: null,
            ClickBag: null,
            EquipWeapon: null
        },
        FirstBattle: {
            Camera: null,
            Skill: null
        }
    },
    Feature: {
        MailOpen: {
            OpenPanel: null
        }
    }
});
```

约定：

- 对外 API 使用 `Guides.Main.FirstLogin` 这类对象 key。
- `key.id` 形如 `godmud2:Main.FirstLogin`，可写入日志、GM 工具和存档。
- `resolveKey(id)` 只作为低层 escape hatch，且只能解析已注册 key。

## 初始化

```ts
import { FLFrameworkLaunch, GuideModule } from "fl-framework";
import { Guides } from "./guide-keys";

const guide = FLFrameworkLaunch.getModule(GuideModule);

guide.registerTree(Guides);
guide.setHostAdapter(projectGuideHost);
guide.setProgressAdapter(projectGuideProgress);
guide.setConfigConditionResolver(projectGuideConditionResolver);
```

`registerTree()` 会注册整棵 key 树。`setHostAdapter()` 接表现层，`setProgressAdapter()` 接完成进度，`setConfigConditionResolver()` 让策划配表中的条件 id 能被项目解释。

## Host Adapter

Host adapter 是引导系统和具体游戏表现之间的边界。框架不直接创建 UI 遮罩、不移动镜头、不暂停战斗，而是发出动作和锁请求。

```ts
const projectGuideHost = {
    async onFlowStart(context) {
        guideLogger.info("start", context.flow.key.id);
    },

    async onStepStart(context) {
        guideLogger.info("step", context.step?.key.id);
    },

    async executeAction(action, context) {
        switch (action.type) {
            case "dialog":
                await dialogSystem.play(action.payload);
                break;
            case "spotlight":
                guideOverlay.focus(action.target);
                break;
            case "camera.move":
                await cameraSystem.moveTo(action.payload);
                break;
            case "timeline.play":
                await timelineSystem.play(action.payload);
                break;
            default:
                await customGuideActions.execute(action, context);
                break;
        }
    },

    acquireLock(lock) {
        switch (lock.type) {
            case "input":
                inputSystem.setGuideBlocked(true);
                return { release: () => inputSystem.setGuideBlocked(false) };
            case "battle":
                battleSystem.pauseGuideUnsafeOperations(lock.payload);
                return { release: () => battleSystem.resumeGuideUnsafeOperations(lock.payload) };
            case "camera":
                cameraSystem.lock("guide");
                return { release: () => cameraSystem.unlock("guide") };
            default:
                return undefined;
        }
    },

    async onFlowFinish(result) {
        guideOverlay.clear();
        guideLogger.info("finish", result.flowKey.id, result.reason);
    }
};
```

锁会在 step 完成、flow 完成、跳过、失败和 `destroy()` 时统一释放。项目侧不要在 adapter 中长期持有未登记资源。

## Progress Adapter

引导完成进度通常不是全局统一的。单机游戏可能是全局或存档级，网游通常至少有账号级和角色级。

```ts
const projectGuideProgress = {
    isFlowCompleted(key) {
        return storage.getBoolean(`guide.${key.id}`, false, StorageScopeType.Character);
    },

    setFlowCompleted(key, completed) {
        storage.setBoolean(`guide.${key.id}`, completed, StorageScopeType.Character);
    }
};
```

建议：

- 账号通用教学用账号级 scope。
- 角色成长、职业、关卡、战斗教学用角色级 scope。
- 临时会话教学或 QA 重放可用 session/custom scope。
- 如果进度由服务器控制，adapter 内部可读写本地缓存并等待服务端同步。

## 代码式注册流程

```ts
guide.registerFlow({
    key: Guides.Main.FirstBattle,
    priority: 100,
    triggerEvents: ["battle.enter"],
    when: ({ event }) => event?.payload?.battleId === "first_battle",
    steps: [
        {
            key: Guides.Main.FirstBattle.Camera,
            locks: [{ type: "input" }, { type: "camera" }],
            actions: [
                { type: "camera.move", payload: { target: "enemyBoss", duration: 0.6 } },
                { type: "dialog", payload: { textId: "guide.firstBattle.camera" } }
            ]
        },
        {
            key: Guides.Main.FirstBattle.Skill,
            locks: [{ type: "battle", payload: { allowOnly: "skill_1" } }],
            actions: [{ type: "spotlight", target: "skillButton1" }],
            waitEvent: "battle.skill.used",
            completeWhen: ({ event }) => event?.payload?.skillId === "skill_1"
        }
    ]
});
```

`triggerEvents` 用于自动触发时收窄候选流程。大型项目中不要让所有 flow 都成为通用候选，否则频繁 `notifyEvent()` 会持续检查大量 `when`。

## 配表式注册流程

适合把引导交给策划表维护。项目侧只保留 condition/action 的解释器。

```ts
guide.registerFlowConfig("godmud2", {
    key: ["Main", "FirstLogin"],
    priority: 200,
    triggerEvents: ["game.login.ready"],
    when: { id: "roleLevelAtLeast", payload: { level: 1 } },
    steps: [
        {
            key: ["Main", "FirstLogin", "Dialog"],
            actions: [
                { type: "dialog", payload: { textId: "guide.login.1" } }
            ]
        },
        {
            key: ["Main", "FirstLogin", "ClickBag"],
            actions: [
                { type: "spotlight", target: "main.bagButton" }
            ],
            waitEvent: "ui.main.bag.clicked"
        }
    ]
});

guide.setConfigConditionResolver((condition, context) => {
    switch (condition.id) {
        case "roleLevelAtLeast":
            return role.level >= condition.payload.level;
        case "featureOpen":
            return featureSystem.isOpen(condition.payload.featureId);
        default:
            return false;
    }
});
```

## 非侵入式推进

业务侧在自然事件发生处调用 `notifyEvent()`，无需判断当前是否正在引导。

```ts
ui.on("main.bag.clicked", () => {
    guide.notifyEvent("ui.main.bag.clicked");
});

battle.on("skill.used", (skillId) => {
    guide.notifyEvent("battle.skill.used", { skillId });
});
```

当没有运行中的 flow 时，`notifyEvent()` 会尝试按 `triggerEvents` 找到候选 flow 并自动启动。运行中时，只有当前 step 的 `waitEvent` 匹配且 `completeWhen` 通过才会推进。未被当前 step 消费的运行中事件会进入 pending 队列，当前 flow 完成后按原事件顺序重放，用于支持“玩家在一个引导里顺手触发了另一个功能入口”的真实操作场景。

## 运行中事件队列

```ts
guide.setPendingEventLimit(64);
const queued = guide.getPendingEventCount();
guide.clearPendingEvents();
```

- 默认队列上限为 `32`，设置为 `0` 可禁用运行中事件缓存。
- 队列满时会丢弃最早的事件，保留最近发生的业务事件。
- `destroy()` 会清空队列；切账号、切角色、退出战斗或 GM 重置引导时，项目侧也可以主动调用 `clearPendingEvents()`。
- 队列只缓存“当前 flow 运行期间没有被当前 step 消费”的事件；当前 step 匹配 `waitEvent` 且 `completeWhen` 通过时仍会立即推进。
- 大型项目仍应给 flow 配好 `triggerEvents`，避免 pending 事件重放时扫描过多候选 flow。

## 配表校验

```ts
const result = guide.validateFlowConfig("godmud2", guideConfig, {
    supportedActionTypes: ["dialog", "spotlight", "camera.move", "timeline.play"],
    supportedConditionIds: ["roleLevelAtLeast", "featureOpen"],
    knownEventTypes: ["game.login.ready", "ui.main.bag.clicked", "battle.skill.used"],
    requireTriggerEvents: true
});

if (!result.valid) {
    throw new Error(result.issues.map((issue) => issue.message).join("\n"));
}

const registeredResult = guide.validateRegisteredFlows({
    supportedActionTypes: ["dialog", "spotlight", "camera.move", "timeline.play"],
    knownEventTypes: ["game.login.ready", "ui.main.bag.clicked", "battle.skill.used"]
});
```

`validateFlowConfig()` 只校验策划配表描述，不注册、不启动、不执行 condition。适合放在导表、CI、编辑器预检查或 GM 工具上传前。`validateRegisteredFlows()` 用于检查运行时已经注册的代码式 flow 和配表式 flow。

## 手动控制

```ts
await guide.start(Guides.Main.FirstLogin);
await guide.start(Guides.Main.FirstLogin, true); // force 忽略进度与进入条件
await guide.tryStart(undefined, { type: "game.login.ready" });
await guide.completeCurrentStep();
await guide.skip();
await guide.cancel();
guide.resetProgress(Guides.Main.FirstLogin);
```

重入保护：

- `completeCurrentStep()` 在 step finish 回调期间只允许一次推进。
- `enterStep()` 在异步 `onStepStart` 和 `executeAction` 后会校验 flow/step 快照。
- `finishCurrentFlow()` 在结束中锁住 flow，重复 skip/cancel/fail/complete 会复用同一个结果或被忽略。

## UI 绑定与调试

```ts
const unbind = guide.bind((state) => {
    guideDebugPanel.render({
        status: state.status,
        flow: state.flowKey?.id,
        step: state.stepKey?.id,
        waitingFor: state.waitingFor,
        error: state.error
    });
});
```

`GuideState.status` 常见值：

- `idle`：空闲。
- `preparing`：flow 刚启动，等待 `onFlowStart`。
- `running`：进入 step，正在执行 action。
- `waiting`：等待业务事件。
- `completed`、`skipped`、`failed`：终态通知。

## 大型项目建议

- 所有 key 集中声明，禁止业务散落字符串。
- 所有 flow 都尽量声明 `triggerEvents`，只让少量兜底 flow 保持通用候选。
- 复杂表现放到 host adapter 或 action registry，不把引擎对象塞进 flow 配置。
- action 应保持可重放和可取消，长动画、镜头、timeline 返回 Promise。
- step 涉及暂停、输入屏蔽、战斗限制时必须声明 `locks`。
- 进度按业务归属选择全局、账号、角色或服务器 scope。
- 线上调试面板订阅 `GuideState`，至少展示 flow、step、waitingFor、error。
- 引导配置上线前跑一次 dry-run 校验：key 是否存在、action type 是否支持、condition id 是否支持。

## 当前能力自检

`guide` 模块已经具备支撑大型项目的核心运行时能力：对象 key、配表入口、事件触发索引、异步步骤快照校验、完成与结束重入保护、锁生命周期、host adapter、progress adapter 和状态订阅。它刻意不内置具体遮罩、镜头、剧情播放器和暂停系统，因为这些强依赖引擎与项目表现，应该由 adapter 负责。

仍建议项目侧补齐：

- 引导配置校验工具，用于 CI 或编辑器导表阶段发现无效 action/condition/key。
- 引导调试面板，用于查看当前 flow/step、等待事件和完成进度。
- Godot/Cocos/Unity 各自的 host adapter helper，如遮罩、点击穿透、镜头动作、timeline 动作。
- 服务端进度同步策略，如果引导进度不是纯本地。
