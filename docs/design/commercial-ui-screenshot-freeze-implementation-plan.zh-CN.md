# 商业级 UI Screenshot Freeze 实施计划

> 关联 Spec: [docs/design/commercial-ui-framework-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-framework-spec.zh-CN.md)
> 关联 Spike: [docs/design/commercial-ui-screenshot-freeze-spike.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-screenshot-freeze-spike.zh-CN.md)
> 创建日期: 2026-04-09
> 状态: 草稿

## 1. 实施目标

本轮不把 screenshot freeze 做成默认能力，而是把它设计为一项“框架层可选能力”，由 UI 运行时通过统一抽象调用，由各引擎 adapter 按自身能力决定是否实现。

最终要形成的结构是三层分离：

1. 框架层
- 定义 freeze 抽象协议、能力判定、会话生命周期与回退规则。
- `UIModule` 及其协同模块只依赖抽象，不直接依赖 `RenderTexture`、`Camera`、`SpriteFrame` 等引擎对象。

2. adapter 层
- 各引擎通过 backend 实现具体截图、替身节点创建、临时资源释放。
- 不支持该能力的引擎可以不实现，也可以显式返回 `supported: false`。

3. UI 框架层
- 仍由 `UIModalCoordinator` 负责 modal 语义计算。
- 由新增的 `UIFreezeCoordinator` 决定是否进入 freeze、何时回退、何时清理会话。

这套结构与当前资源释放体系保持一致，参考现有“框架接口 + adapter backend + bootstrap 注入”的模式：
- `IAssetReleaseBackend`
- `CocosAssetReleaseBackend`
- `bootstrapCocosFramework()` 注入

因此，screenshot freeze 的实现方向应当是：
- 框架层新增 `IUIFreezeBackend` 抽象
- Cocos 先落一个 `CocosUIFreezeBackend`
- Unity / Godot 暂不实现时，UI 自动退回到 `pauseBelow + suspendHeavyEffectsBelow`

## 2. 关键架构决策

### 2.1 最终采用的方案

方案 A：先在 Cocos helper 内部直接做截图能力，再由 UI 模块直接调用 Cocos helper
- 优点：第一轮看起来接入快。
- 缺点：能力边界会被锁死在 Cocos adapter 中，后续 Unity / Godot 很难对齐；UI 运行时也会开始感知引擎细节。
- 结论：不采用。

方案 B：框架层抽象 screenshot freeze backend，adapter 层具体实现，UI 框架只消费抽象
- 优点：
  - 结构与资源释放体系一致，长期维护成本更低。
  - UI 运行时不依赖任何单一引擎对象。
  - 不支持 freeze 的引擎可以安全缺省，不阻塞主链路。
  - 后续扩展为静态化、模糊背景、低精度快照等形态时，不需要重写 UI 核心。
- 缺点：第一轮会多出协议层与注入点。
- 结论：采用。

### 2.2 不把截图逻辑塞进 `UIModalCoordinator`

`UIModalCoordinator` 当前职责是“根据当前 UI 栈计算跨层 modal 状态”，这部分职责已经清晰稳定。

screenshot freeze 需要处理的是：
- 当前目标是否允许 freeze
- 当前 backend 是否支持 freeze
- 当前场景能否成功截图
- 会话创建、恢复、失败回退与资源释放

这些都属于独立的运行时能力，不应继续污染 `UIModalCoordinator`。因此本轮明确采用：
- `UIModalCoordinator` 只产出 modal 状态
- `UIFreezeCoordinator` 只消费 modal 状态并驱动 freeze backend

### 2.3 不支持 freeze 的引擎不需要补齐“空实现功能”

这里有一个边界要明确：
- “没有 backend” 本身就是一种合法状态
- UI 运行时必须把“无 backend”视为“能力不可用”，并自动回退到现有 `pauseBelow + suspendHeavyEffectsBelow`

也就是说，框架不要求所有 adapter 都实现截图能力。

## 3. 目标分层设计

### 3.1 框架层

建议新增以下内部协议或运行时对象：

1. `IUIFreezeBackend`
- 由框架层定义。
- 由 adapter 实现。
- 负责能力探测、创建 freeze 会话、销毁 freeze 会话。

2. `UIFreezeCapability`
- 描述当前 backend 是否支持 freeze，以及支持的模式。
- 第一轮可只支持：`none | screenshot`

3. `UIFreezeRequest`
- 表示一次 freeze 请求。
- 至少包含：目标 `IUICtrl`、目标 layer、触发来源 layer、会话 key。

4. `UIFreezeSession`
- 表示一次成功进入 freeze 的运行时会话。
- 框架层只持有抽象句柄，不持有引擎对象类型。

5. `UIFreezeCoordinator`
- 负责把 `UIModalCoordinator` 的结果与 `freezeBelow`、backend capability、UI 状态组合起来。
- 负责会话创建、复用、恢复、失败回退与销毁。

第一轮不建议急着把它们全部变成公开 API。更稳的做法是：
- 先作为框架内部协议落地
- 等 Cocos 试点跑顺后，再决定哪些对象要开放给业务或其他 adapter

### 3.2 adapter 层

Cocos 第一轮建议新增：
- `adapter/cocos/ui/cocos-ui-freeze-backend.ts`

职责：
- 根据请求对目标 Page 生成截图
- 生成并维护统一的 freeze 替身节点
- 管理临时 `RenderTexture`、`SpriteFrame` 等资源
- 在会话结束时正确释放临时资源
- 在当前场景不满足条件时显式返回失败，让框架层回退

Bootstrap 接入方式建议与资产释放一致：
- 在 `bootstrapCocosFramework()` 中新增可选 `uiFreezeBackend` 注入项
- 默认情况下可自动创建 `CocosUIFreezeBackend`
- 明确允许传入 `null` 关闭默认 freeze backend

### 3.3 UI 框架层

`UIModule` 不应直接操作任何引擎截图对象，只应：
- 查询 show config 中的 `modalPolicy.freezeBelow`
- 将 `UIModalCoordinator` 的状态交给 `UIFreezeCoordinator`
- 在打开、关闭、销毁、恢复时通知 `UIFreezeCoordinator`
- 在 freeze 不可用时自动维持现有 `pauseBelow + suspendHeavyEffectsBelow` 行为

这意味着框架层需要做到：
- freeze 失败不影响 UI 打开链路
- freeze 缺失不影响 UI 关闭链路
- freeze 会话异常中断时也能回收干净

## 4. 任务拆解

### 4.1 通用协议与框架层

- [x] **TODO-G1: 定义 freeze backend 抽象与运行时协议**
  - 描述：新增框架层 freeze 协议，明确 capability、request、session、回退规则与可见边界。
  - 涉及文件：
    - `src/ui/i-ui-freeze-backend.ts`（新增）
    - `src/ui/ui-freeze-types.ts`（新增，可选）
    - `src/ui/i-ui-module.ts`
    - `src/ui/ui-show-config.ts`
    - `docs/design/commercial-ui-screenshot-freeze-spike.zh-CN.md`
    - `docs/design/commercial-ui-screenshot-freeze-implementation-plan.zh-CN.md`
  - 验收标准：
    - UI 核心只依赖抽象，不感知引擎对象类型
    - `freezeBelow` 被定义为“允许进入 freeze 候选流程”，而不是“强制截图”
    - 无 backend 与 backend 不支持两种情况都能被统一表达

- [x] **TODO-S1: 新增 `UIFreezeCoordinator` 并接入 `UIModule`**
  - 描述：新增独立 freeze 调度器，消费 modal 状态与 show config，统一驱动 freeze 会话生命周期。
  - 涉及文件：
    - `src/ui/ui-freeze-coordinator.ts`（新增）
    - `src/ui/ui-module.ts`
    - `src/ui/ui-modal-coordinator.ts`
    - `src/ui/i-ui-module.ts`
  - 依赖：`TODO-G1`
  - 验收标准：
    - `UIModalCoordinator` 不承担截图执行职责
    - `UIModule` 能在有 backend、无 backend、backend 失败三种情况下稳定运行
    - freeze 会话不会在 close / destroy 后残留

- [x] **TODO-S2: 补 freeze 生命周期挂点与清理边界**
  - 描述：为 UI 控制器与运行时状态补齐 freeze 进入、恢复、销毁边界，确保其与 `cover/pause` 语义解耦。
  - 涉及文件：
    - `src/ui/i-ui-ctrl.ts`
    - `src/ui/ui-module.ts`
    - `adapter/cocos/ui/cocos-ui-ctrl.ts`
  - 依赖：`TODO-S1`
  - 验收标准：
    - freeze 生命周期与 `coveredByModal` / `pause` 不混淆
    - 关闭或销毁页面时会强制清理相关 freeze 会话
    - 同一页面多次进入/退出 freeze 时状态恢复一致

### 4.2 Cocos adapter 层

- [x] **TODO-C1: 实现 `CocosUIFreezeBackend` 与 bootstrap 注入**
  - 描述：在 Cocos adapter 中落第一版 screenshot freeze backend，并把注入边界接入 bootstrap。
  - 涉及文件：
    - `adapter/cocos/ui/cocos-ui-freeze-backend.ts`（新增）
    - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
    - `adapter/cocos/index.ts`
    - `examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts`
  - 依赖：`TODO-G1`
  - 验收标准：
    - backend 能独立声明 capability
    - backend 能创建、显示、销毁截图替身
    - 传入 `null` 或 capability 不支持时，主链路自动回退，不影响 UI 行为

- [x] **TODO-C2: 把 Cocos starter 首页接成 freeze 试点页面**
  - 描述：仅用 starter 首页验证第一轮 freeze 闭环，不扩到多页面、多层级。
  - 涉及文件：
    - `examples/cocos/cocos-start-template/assets/scripts/starter-config.ts`
    - `examples/cocos/cocos-start-template/assets/scripts/ui/starter-home-ui-ctrl.ts`
    - `examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts`
  - 依赖：`TODO-S1`、`TODO-S2`、`TODO-C1`
  - 验收标准：
    - 首页被 Popup / Overlay 覆盖时可进入 freeze 试点链路
    - 关闭上层 UI 后首页能恢复真实显示
    - 反复打开/关闭不会累积残留替身节点或截图资源

### 4.3 验证与文档

- [x] **TODO-G2: 补回归测试、示例验证与测试报告**
  - 描述：在 freeze backend 抽象落地后补齐最小回归测试、示例工程验证步骤与报告。
  - 涉及文件：
    - `tests/regression/index.ts`
    - `docs/commercial-ui-screenshot-freeze-spike-validation-report-2026-04-09.zh-CN.md`（新增）
    - `docs/project-usage-guide.zh-CN.md`
  - 依赖：`TODO-S1`、`TODO-S2`、`TODO-C1`、`TODO-C2`
  - 验收标准：
    - 至少覆盖成功路径、失败回退、资源清理三类验证
    - 文档明确说明“无 backend 时如何退化”
    - 产出独立测试报告

## 5. 依赖关系与执行顺序

严格依赖链：
- `TODO-G1 -> TODO-S1`
- `TODO-G1 -> TODO-C1`
- `TODO-S1 -> TODO-S2`
- `TODO-S1 + TODO-S2 + TODO-C1 -> TODO-C2`
- `TODO-S1 + TODO-S2 + TODO-C1 + TODO-C2 -> TODO-G2`

推荐执行顺序：
1. `TODO-G1`
2. `TODO-S1`
3. `TODO-C1`
4. `TODO-S2`
5. `TODO-C2`
6. `TODO-G2`

这样安排的原因是：
- 先把协议定稳，避免先写出 Cocos 私有 helper 再被迫上提抽象。
- `UIModule` 与 `adapter` 可以围绕同一组接口并行收敛。
- 示例工程接入必须放在协议与 backend 都稳定之后，否则很容易把示例代码做成反向约束。

## 6. 测试标准

### 6.1 单元 / 回归测试标准

- `TODO-G1`
  - 验证无 backend、backend 不支持、backend 支持三种 capability 表达一致
  - 验证 `freezeBelow` 只是候选开关，不等于强制截图

- `TODO-S1`
  - 验证 `UIFreezeCoordinator` 只消费 modal 状态，不改写 `UIModalCoordinator` 职责
  - 验证 freeze 创建失败时自动退回 `pauseBelow + suspendHeavyEffectsBelow`
  - 验证 close / destroy 后不会残留 freeze 会话

- `TODO-S2`
  - 验证 freeze 生命周期与 `cover/pause/resume` 不重复触发
  - 验证恢复顺序稳定，不会出现重复恢复或漏恢复

- `TODO-C1`
  - 验证 Cocos backend 在成功与失败两条路径上都能正确清理
  - 验证重复 freeze 时替身节点不会无限堆积

- `TODO-C2`
  - 验证 starter 首页进入/退出 freeze 的可见状态变化
  - 验证关闭 Popup / Overlay 后首页恢复正常

### 6.2 集成 / 场景验证标准

场景一：Popup 触发 freeze
1. 打开首页。
2. 打开 Popup。
3. 观察首页是否进入 screenshot freeze 替身显示。
4. 关闭 Popup。
5. 观察首页是否恢复真实节点显示。

期望：
- freeze 成功时显示替身。
- freeze 失败时自动退回 `pause + suspendHeavyEffects`。
- UI 打开链路不报错。

场景二：Overlay 触发 freeze
1. 打开首页。
2. 打开 Overlay。
3. 观察首页 freeze 状态。
4. 关闭 Overlay。

期望：
- 首页能够按 capability 与 policy 正确进入或跳过 freeze。
- 关闭后恢复真实页面。

场景三：backend 缺失或禁用
1. bootstrap 时显式传入 `uiFreezeBackend: null`。
2. 重复打开 Popup / Overlay。

期望：
- 不创建 screenshot 替身。
- 仍维持现有 modal、pause、heavy effect suspend 行为。
- 不影响 UI 业务逻辑。

场景四：资源释放
1. 多次触发 freeze / restore。
2. 观察截图替身、临时纹理、临时节点是否回收。

期望：
- 不出现会话泄漏。
- 不出现替身节点残留。
- 不把 freeze 临时资源混入长期 UI 资源缓存。

## 7. 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 先在 adapter 内做私有 helper，后续再上提抽象 | 架构反复返工 | 严格按 `TODO-G1 -> TODO-S1/C1` 顺序执行 |
| `UIModule` 直接感知引擎类型 | 破坏跨引擎边界 | 所有 freeze 会话只暴露抽象句柄，不暴露引擎对象 |
| backend 缺失时逻辑分叉散落各处 | 难维护且容易漏回退 | 统一由 `UIFreezeCoordinator` 承担 capability 判断与回退 |
| Cocos 截图链路在某些场景不稳定 | 第一轮试点失败 | 先只锁定 starter 的单 Canvas、单主相机场景 |
| freeze 临时资源未及时清理 | 显存与节点泄漏 | backend 必须把资源释放绑定到 freeze session 生命周期 |

## 8. 开放问题

1. `UIFreezeCoordinator` 第一轮是否只做内部类，还是先暴露到 `src/ui/index.ts`。
2. `onFreezeStart / onFreezeEnd` 是否在第一轮进入公共控制器协议，还是先在内部验证后再开放。
3. Cocos 第一轮的 freeze host 应放在独立 `FreezeRoot`，还是先挂在现有 `OverlayRoot` 之下。
4. 后续如果不是 screenshot，而是静态化 / 模糊背景 / 低清快照，是否统一复用 `IUIFreezeBackend` 形态。
