# 商业级 UI Task 5 首批最小编码范围

## 1. 文档目的

这份文档用于把 [商业级 UI Task 5 文件级实施切片](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-task5-implementation-slices.zh-CN.md) 再压缩成第一批真正可编码的最小 patch 范围。

目标不是一次做完全部 UI 商业化改造，而是先打通一条最短主链：

- UI 配置能表达 `uiKind/layer`
- 打开 UI 时可以不再依赖业务层手写 group 名
- Cocos bootstrap 能建立五层 root/group 语义
- starter 示例能按新配置跑通 Page / Popup 的基础打开链路

这一批完成后，框架就从“只有双层 group 和业务硬编码 groupName”进入“有正式 layer 协议”的状态。

## 2. 为什么要先切首批最小范围

如果直接把 Task 5 全量铺开，首轮实现会同时改动：

- 核心协议
- 核心运行时
- Cocos 适配层
- popup mask helper
- 跨组 modal 协调
- starter 示例
- 文档与回归

这样首轮回归面太大，风险主要有三类：

1. API 漂移过大，starter 先坏掉
2. modal 协调和 layer/group 映射混在一起，问题难定位
3. 示例 prefab 结构调整与 runtime 协议调整相互缠绕

因此第一批 patch 必须只打通“配置 -> 打开 -> root/group 映射”主链，把复杂的 modal 生命周期与 mask 统一 helper 放到第二批。

## 3. 首批 patch 的核心目标

首批 patch 只完成下面四件事：

1. `UIShowConfig` 正式支持 `uiKind/layer`
2. `IUIModule.openUICtrl` 支持 options 形式，并允许从配置推导 group
3. `bootstrapCocosFramework` 支持五层 root/group 的双模式兼容输入
4. starter 示例迁移到新 layer 配置，不再依赖业务手填 popup group 名

## 4. 首批 patch 范围

### 4.1 必改文件

#### [ui-show-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-show-config.ts)

要做：

- 新增 `UIKind`
- 新增 `UILayerName`
- 扩展 `UIShowConfig`
  - `uiKind?`
  - `layer?`
  - `defaultPauseCoveredUIForm?`

这一批先不引入完整 `maskPolicy/modalPolicy/closePolicy` 类型实现，只预留字段或留到第二批。

#### [i-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-ctrl-helper.ts)

要做：

- 扩展 `IUICtrlCreateContext`
  - `uiKind?`
  - `layer?`

这一批先只带最小语义字段。

#### [i-ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-module.ts)

要做：

- 新增 `OpenUICtrlOptions`
  - `uiGroupName?`
  - `userData?`
  - `pauseCoveredUIForm?`
  - `targetLayer?`
- 增加新的 overload

目标：

- 不破坏旧 API
- 为 `openUICtrl(UIID, options)` 建立类型入口

#### [ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-module.ts)

要做：

- 兼容解析旧签名和新 options 签名
- `buildUICtrlCreateContext()` 带上 `uiKind/layer`
- 当未显式传入 `uiGroupName` 时，按 `showConfig.layer` 推导 group

第一批中不做：

- `UIModalCoordinator`
- 跨组 cover/pause 分发

#### [cocos-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/bootstrap/cocos-framework-bootstrap.ts)

要做：

- 扩展 `CocosFrameworkBootstrapOptions`
  - `pageRoot?`
  - `hudRoot?`
  - `overlayRoot?`
  - `toastRoot?`
  - `pageGroupName?`
  - `hudGroupName?`
  - `overlayGroupName?`
  - `toastGroupName?`
- 保留 `uiRoot/popupRoot/entityRoot`
- 建立双模式兼容回退
- 创建五层 group

第一批不做：

- 复杂 layer 优先级调试能力

#### [cocos-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/ui/cocos-ui-ctrl-helper.ts)

要做：

- 让 `UIShowConfigRegistry` 支持 `uiKind/layer`
- 让 `getUICtrlShowConfig()` 返回最小扩展字段

#### [starter-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/starter-config.ts)

要做：

- 首页配置增加：
  - `uiKind: "page"`
  - `layer: "Page"`
- 弹框配置增加：
  - `uiKind: "popup"`
  - `layer: "Popup"`

第一批不做：

- 完整 `maskPolicy/modalPolicy/closePolicy`

#### [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts)

要做：

- 创建：
  - `PageRoot`
  - `HUDRoot`
  - `PopupRoot`
  - `OverlayRoot`
  - `ToastRoot`
- bootstrap 改为传入新 root 参数

#### [starter-home-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/starter-home-ui-ctrl.ts)

要做：

- 打开 popup 时不再依赖 `STARTER_POPUP_GROUP_NAME`
- 改为通过新 options 或默认 layer 推导来打开

### 4.2 本批次明确不改的文件

- [i-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-ctrl.ts)
- `src/ui/ui-modal-coordinator.ts`
- [cocos-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/ui/cocos-ui-ctrl.ts)
- `adapter/cocos/ui/cocos-ui-mask-helper.ts`
- [starter-popup-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/starter-popup-ui-ctrl.ts)

原因：

- 这些文件对应的是第二批主题：
  - 跨组 modal 生命周期
  - popup 标准 mask 结构
  - 重资源 suspend/resume

## 5. 首批成功标准

首批 patch 完成后，应满足：

1. `starter-config.ts` 能只靠 `UIShowConfig.layer` 驱动 Page / Popup 打开
2. starter 首页打开 popup 时，不再手工传 `Popup` group 名
3. Cocos 侧 root/group 已具备五层语义
4. 旧调用方式仍然能工作
5. `build-script:cocos` 和 starter TypeScript 检查通过

## 6. 第二批再做什么

第二批再进入这些内容：

1. `maskPolicy/modalPolicy/closePolicy`
2. `UIModalCoordinator`
3. `IUICtrl` modal 生命周期扩展
4. `starter-popup-ui-ctrl.ts` 标准 `Mask + Panel + Content`
5. popup/page 与 `CocosAssetScopeComponent` 的示例挂点强化

## 7. 推荐编码顺序

首批 patch 建议固定顺序：

1. `src/ui/ui-show-config.ts`
2. `src/ui/i-ui-ctrl-helper.ts`
3. `src/ui/i-ui-module.ts`
4. `src/ui/ui-module.ts`
5. `adapter/cocos/ui/cocos-ui-ctrl-helper.ts`
6. `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
7. `examples/cocos/cocos-start-template/assets/scripts/starter-config.ts`
8. `examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts`
9. `examples/cocos/cocos-start-template/assets/scripts/ui/starter-home-ui-ctrl.ts`

## 8. 这批为什么是最优切法

这批切法的好处是：

- 它打通的是主干协议，不是枝叶能力
- 它不会一开始就把 modal 和 popup prefab 结构绑死
- 它能最快验证“layer 驱动打开 UI”这件事是否成立
- 它能把后续第二批改动面压缩到真正的 modal/交互治理问题上

因此，这是当前最稳、最适合商业框架渐进升级的首批 patch 范围。
