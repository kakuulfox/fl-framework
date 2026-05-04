# Guide Module

`guide` 模块提供框架级引导运行时内核。它不内置具体游戏剧情、UI 样式或宿主节点，而是负责 key 管理、flow/step 编排、action 调度、事件推进、锁释放、状态订阅和进度协议。

## 主要类型

- `GuideModule`：引导模块入口。
- `GuideKey`：引导对象 key。业务侧不应直接传裸字符串。
- `defineGuideKey()`：创建单个引导 key。
- `defineGuideTree()`：声明引导树，返回可补全的对象 key 树。
- `GuideFlow`：完整引导流程。
- `GuideStep`：引导步骤，包含动作、等待事件、进入条件和锁。
- `GuideAction`：交给宿主 adapter 执行的动作描述。
- `GuideHostAdapter`：宿主表现适配器，例如对话、遮罩、镜头、timeline、暂停表现。
- `GuideProgressAdapter`：流程完成状态读写协议。
- `GuideState`：当前引导运行状态。

## 典型用法

```ts
const Guides = defineGuideTree("godmud2", {
    Main: {
        FirstBattle: {
            Dialog: null,
            ClickAttack: null
        }
    }
});

const guide = FLFrameworkLaunch.getModule(GuideModule);
guide.registerTree(Guides);
guide.setHostAdapter(projectGuideHost);
guide.setProgressAdapter(projectGuideProgress);

guide.registerFlow({
    key: Guides.Main.FirstBattle,
    steps: [
        {
            key: Guides.Main.FirstBattle.Dialog,
            locks: [{ type: "input" }],
            actions: [{ type: "dialog", payload: { textId: "guide.firstBattle.1" } }]
        },
        {
            key: Guides.Main.FirstBattle.ClickAttack,
            locks: [{ type: "battle" }],
            actions: [{ type: "spotlight", target: "attackButton" }],
            waitEvent: "battle.attackClicked"
        }
    ]
});

await guide.start(Guides.Main.FirstBattle);
```

## 非侵入式推进

引导步骤可以通过 `waitEvent` 等待业务自然事件：

```ts
guide.notifyEvent("battle.attackClicked", { skillId: "normalAttack" });
```

如果 step 同时声明 `completeWhen`，只有事件满足条件时才会推进。这样业务侧只需要在已有事件处通知框架，不需要知道当前是否有引导正在等待。

## 锁与恢复

step 可以声明 `locks`：

- `input`：输入锁。
- `ui`：UI 导航或关闭锁。
- `battle`：战斗操作锁。
- `camera`：镜头锁。
- `timeline`：剧情演出锁。
- `custom`：项目自定义锁。

`GuideModule` 会在 step 完成、flow 完成、跳过、失败和 destroy 时释放锁。宿主 adapter 只需要返回 `GuideLockHandle`。

## 进度协议

`GuideProgressAdapter` 负责读取和写入 flow 完成状态。项目可以把它接到 `StorageModule` 的全局、账号级、角色级或会话级 scope，也可以接到服务端或 Godot 项目存档。

## Key 约定

- 对外业务 API 使用 `GuideKey` 对象，例如 `Guides.Main.FirstBattle`。
- `key.id` 是稳定调试 id，例如 `godmud2:Main.FirstBattle`，可用于日志、诊断和存档。
- `resolveKey(id)` 是低层 escape hatch，只有已注册 key 才能解析。
