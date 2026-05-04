---
feature: add-guide-module
created: 2026-05-05
step: design_doc
---

# 引导模块设计

## 设计边界

`GuideModule` 只提供引导运行时内核，不内置具体游戏剧情、不创建具体宿主节点、不绑定 Cocos/Godot/Unity 的 UI 或相机实现。项目侧负责声明引导内容与宿主 adapter，框架负责流程状态、动作调度、事件推进、锁释放和进度记录。

## 核心模型

- `GuideKey`：对象式 key，承载 namespace、path、segments 和稳定 id。
- `GuideFlow`：一条完整引导流程，包含若干 `GuideStep`。
- `GuideStep`：单步引导，包含进入条件、完成条件、动作列表、等待事件和锁申请。
- `GuideAction`：宿主动作描述，框架按顺序交给 `GuideHostAdapter.executeAction()` 执行。
- `GuideLockRequest`：输入锁、UI 锁、战斗锁、镜头锁、剧情锁等资源声明。
- `GuideProgressAdapter`：完成状态读写协议，可接 StorageModule 或项目存档。

## 运行流程

1. 项目侧集中声明 guide tree，并注册 flow。
2. 业务事件或项目入口调用 `start()` / `tryStart()` / `notifyEvent()`。
3. 模块检查进度、进入条件和当前运行态。
4. 进入 step 前申请锁，进入后顺序执行 action。
5. 若 step 等待事件，状态进入 `waiting`；收到匹配事件后推进。
6. step 完成后释放 step 锁并进入下一 step。
7. flow 完成后写入进度并通知订阅者。

## 异常与恢复

- action 或 adapter 抛错时 flow 进入 `failed`，模块释放所有锁并通知状态变化。
- `skip()` 会释放锁并按策略写入进度。
- `destroy()` 清空 flow、事件等待、订阅者和锁，保证宿主资源不会被长期占用。
