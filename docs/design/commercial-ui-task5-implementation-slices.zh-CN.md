# 商业级 UI Task 5 文件级实施切片

## 1. 文档目的

这份文档用于把 Task 5 从“实现与文档同步”继续拆解到文件级。

目标是让后续进入代码阶段时具备以下条件：

- 知道先改哪些文件
- 知道每个文件负责哪一层职责
- 知道哪些改动属于兼容扩展，哪些改动属于示例迁移
- 知道哪些文档和测试需要同步

这份文档不等价于正式实现完成，只是把实现切片固定下来。

## 2. 实施总原则

### 2.1 先协议，后适配，最后示例

顺序必须固定：

1. 先扩展核心协议
2. 再扩展 Cocos bootstrap 和 UI helper
3. 再增加跨组 modal 协调
4. 最后改 starter 示例和项目使用文档

原因：

- 如果先改 starter，再回头改协议，示例会反复返工
- 如果先改适配器，但核心协议没定死，后续 public API 会来回漂移

### 2.2 兼容旧 API

第一轮实现必须保留兼容：

- `UIShowConfig` 原字段
- `openUICtrl(UIID, uiGroupName, userData?, pauseCoveredUIForm?)`
- `uiRoot / popupRoot / entityRoot`

新能力以“增量入口”方式加进来。

### 2.3 先让 starter 证明链路成立

第一轮不是做“全功能 UI 系统”，而是让 starter 证明下面链路成立：

- Page 按 layer 打开
- Popup 按 layer 打开
- Popup 遮罩规则统一
- Popup 能影响 Page/HUD
- 关闭后资源释放链路不偏离现有 scope 体系

## 3. 文件级实施切片

### Slice A. 核心协议层

#### A1. [ui-show-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-show-config.ts)

职责：

- 扩展 `UIShowConfig`

需要改动：

- 新增 `UIKind`
- 新增 `UILayerName`
- 新增：
  - `UIMaskPolicy`
  - `UIModalPolicy`
  - `UIClosePolicy`
  - `UIRuntimeFeatures`
- 扩展 `UIShowConfig` 字段

注意：

- 只增量扩展，不删除旧字段

#### A2. [i-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-ctrl-helper.ts)

职责：

- 扩展 controller 创建上下文

需要改动：

- 扩展 `IUICtrlCreateContext`
- 携带 `uiKind/layer/maskPolicy/modalPolicy/closePolicy/runtimeFeatures`

#### A3. [i-ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-module.ts)

职责：

- 增加新的 open options 入口定义

需要改动：

- 新增 `OpenUICtrlOptions`
- 增加：
  - `openUICtrl(UIID: number, options?: OpenUICtrlOptions): number`
  - `openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>`

注意：

- 保留旧 overload

#### A4. [i-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-ctrl.ts)

职责：

- 规划生命周期 V2 扩展点

需要改动：

- 新增可选生命周期接口或在同文件增加可选方法说明
- 第一轮优先补：
  - `onCoveredByModal?`
  - `onUncoveredByModal?`
  - `onSuspendHeavyEffects?`
  - `onResumeHeavyEffects?`

注意：

- 不直接移除 `onInit/onShow/onCover/onPause`

### Slice B. 核心运行时层

#### B1. [ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-module.ts)

职责：

- 统一旧入口和新入口
- 在打开 UI 时构建完整 context
- 接入跨组 modal 调度

需要改动：

- 增加 `OpenUICtrlOptions` 解析逻辑
- 让旧签名内部转入新逻辑
- `buildUICtrlCreateContext()` 扩展为完整 context
- 增加根据 `layer` 推导 group 的逻辑
- 增加 modal 协调调用点：
  - open 后刷新跨组 modal 状态
  - close 后刷新跨组 modal 状态
  - active 后刷新跨组 modal 状态

建议拆出私有方法：

- `normalizeOpenUICtrlOptions(...)`
- `resolveUIGroupByConfig(...)`
- `refreshModalState()`

#### B2. 新增文件：`src/ui/ui-modal-coordinator.ts`

职责：

- 负责跨组 modal 状态计算和分发

建议职责边界：

- 输入：
  - 当前 UI groups
  - 顶层 active UI
  - 每个 UI 的 `modalPolicy`
- 输出：
  - 哪些 layer 被 covered
  - 哪些 layer 被 paused
  - 哪些 layer 需要 suspend heavy effects

注意：

- 第一轮不做 screenshot freeze

#### B3. 可选新增文件：`src/ui/ui-defaults.ts`

职责：

- 存放按 `uiKind` 推导默认 policy 的逻辑

好处：

- 避免把默认值逻辑散落在 `ui-module.ts` 和适配器里

### Slice C. Cocos 适配层

#### C1. [cocos-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/bootstrap/cocos-framework-bootstrap.ts)

职责：

- 扩展 root 输入
- 建立 layer -> group/root 映射

需要改动：

- 扩展 `CocosFrameworkBootstrapOptions`
  - `pageRoot`
  - `hudRoot`
  - `overlayRoot`
  - `toastRoot`
  - 对应 groupName
- 保留 `uiRoot/popupRoot/entityRoot`
- 增加双模式兼容回退
- 第一轮创建 group：
  - Page
  - HUD
  - Popup
  - Overlay
  - Toast

#### C2. [cocos-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/ui/cocos-ui-ctrl-helper.ts)

职责：

- 让 registry 支持新协议字段
- 在 controller 创建时使用完整 context

需要改动：

- 扩展 `UIShowConfigRegistry` 项类型
- 继续兼容：
  - `component`
  - `ctrlFactory`
- 让 `getUICtrlShowConfig()` 返回完整扩展配置，或新增辅助方法

注意：

- 不要破坏现有字符串 `ccclass` 支持

#### C3. [cocos-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/ui/cocos-ui-ctrl.ts)

职责：

- 提供 Cocos 默认 controller 的 modal 生命周期挂点

需要改动：

- 补空实现：
  - `onCoveredByModal`
  - `onUncoveredByModal`
  - `onSuspendHeavyEffects`
  - `onResumeHeavyEffects`

第一轮可先保持默认 no-op。

#### C4. 新增文件建议：`adapter/cocos/ui/cocos-ui-mask-helper.ts`

职责：

- 创建或初始化 popup 的标准遮罩节点

建议提供能力：

- `ensureMaskNode(root, options)`
- `bindMaskClose(maskNode, handler, closePolicy)`
- `applyMaskVisual(maskNode, maskPolicy)`

这样示例工程和真实项目都不需要自己重复造轮子。

### Slice D. 示例工程层

#### D1. [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts)

职责：

- 改造 runtime root 拓扑

需要改动：

- 创建：
  - `PageRoot`
  - `HUDRoot`
  - `PopupRoot`
  - `OverlayRoot`
  - `ToastRoot`
- 把当前状态面板挂 `OverlayRoot`
- bootstrap 改用新 root 入口

#### D2. [starter-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/starter-config.ts)

职责：

- 演示新的 `UIShowConfigRegistry`

需要改动：

- 首页配置加入 `uiKind/layer`
- 弹框配置加入：
  - `uiKind`
  - `layer`
  - `maskPolicy`
  - `modalPolicy`
  - `closePolicy`

#### D3. [starter-home-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/starter-home-ui-ctrl.ts)

职责：

- 演示 Page 侧被 modal 覆盖时的响应

需要改动：

- 不再显式依赖 `STARTER_POPUP_GROUP_NAME`
- 改用新 open options 或默认 layer 逻辑
- 增加：
  - `onPause`
  - `onCoveredByModal`
  - `onResumeHeavyEffects`

#### D4. [starter-popup-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/starter-popup-ui-ctrl.ts)

职责：

- 演示 popup 的标准遮罩和关闭逻辑

需要改动：

- 不再让根节点承担整块关闭逻辑
- 使用标准 `Mask + Panel + Content` 结构
- 关闭行为只绑定 `Mask`
- `Panel` 内点击不关闭

### Slice E. 文档与导出面

#### E1. [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)

职责：

- 把 UI 接入建议升级到新语义

需要改动：

- 增加 `UIKind/Layer` 使用方式
- 增加 popup/mask/modal 的推荐用法
- 增加 Cocos 五层 root 建议

#### E2. [adapter/cocos/README.md](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/README.md)

职责：

- 同步新的 bootstrap 和 UI config 用法

#### E3. `dist/types/**`

职责：

- 实现完成后通过构建同步产物

注意：

- 这一层不手工编辑

## 4. 建议实现顺序

建议实际编码时严格按下面顺序：

1. `src/ui/ui-show-config.ts`
2. `src/ui/i-ui-ctrl-helper.ts`
3. `src/ui/i-ui-module.ts`
4. `src/ui/i-ui-ctrl.ts`
5. `src/ui/ui-modal-coordinator.ts`
6. `src/ui/ui-module.ts`
7. `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
8. `adapter/cocos/ui/cocos-ui-ctrl-helper.ts`
9. `adapter/cocos/ui/cocos-ui-ctrl.ts`
10. `adapter/cocos/ui/cocos-ui-mask-helper.ts`
11. `examples/cocos/cocos-start-template/assets/scripts/starter-config.ts`
12. `examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts`
13. `examples/cocos/cocos-start-template/assets/scripts/ui/starter-home-ui-ctrl.ts`
14. `examples/cocos/cocos-start-template/assets/scripts/ui/starter-popup-ui-ctrl.ts`
15. `docs/project-usage-guide.zh-CN.md`
16. `adapter/cocos/README.md`

## 5. 实现期重点风险

### 5.1 风险一：public API 漂移过大

控制方式：

- 旧签名保留
- 新入口增量增加

### 5.2 风险二：跨组 modal 和同组 cover 混语义

控制方式：

- 保持现有 `onCover/onPause` 只服务同组
- 跨组新增独立可选生命周期

### 5.3 风险三：starter 示例先跑通但协议没收口

控制方式：

- starter 必须严格服从新协议字段
- 不允许再写“业务层手工 groupName + root 挡点击”的回退逻辑

### 5.4 风险四：资源释放与新 popup 结构脱节

控制方式：

- popup/page 根节点统一挂 scope 组件
- 所有动态资源都优先绑定到根 scope

## 6. 进入编码前的完成定义

这份切片文档完成后，应该满足：

1. 已经明确每个文件的改动职责
2. 已经明确推荐编码顺序
3. 已经明确高风险点和控制方式
4. 后续激活 change 后，可以直接开始 Task 5 编码，不需要再重新设计一次

真正进入编码时，建议优先执行：

- [商业级 UI Task 5 首批最小编码范围](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-task5-first-batch.zh-CN.md)
