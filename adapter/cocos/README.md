# Cocos 适配器

`adapter/cocos` 现在的定位是可直接接入 Cocos Creator 项目的适配层，而不是示意模板。

## 能力清单
- `bootstrap/`：一键完成 `asset / objectPool / ui / entity / network` 模块装配。
- `asset/`：支持 `resources` 与自定义 bundle 资源加载，并支持注入 `bundleResolver` 与统一语义 `addressResolver`。
- `ui/`：支持 `UIShowConfigRegistry`，也支持按配置选择自定义 `component` 或 `ctrlFactory`。
- `entity/`：支持 `EntityPrefabRegistry`，并将业务 `entityAssetName` 映射为真实 `bundle + prefabPath` 后加载。
- `network/`：提供可用的 JSON 编解码默认实现，也允许项目注入自定义 `NetworkCodec`。

## 快速接入
```ts
import { cocosAdapter } from "fl-framework";

const context = cocosAdapter.bootstrapCocosFramework({
    uiRoot,
    entityRoot,
    uiConfigs: {
        1001: { bundleName: "ui", prefabPath: "main/main-ui" }
    },
    entityPrefabs: {
        monster_001: { bundleName: "entity", prefabPath: "monster/monster-001" }
    },
    networkChannelId: 1,
    networkRpcTimeout: 10000
});
```

在 Cocos `update(deltaTime)` 中调用：

```ts
FLFrameworkLaunch.update(deltaTime, deltaTime);
```

场景销毁时调用：

```ts
FLFrameworkLaunch.shutdown();
```

## 关键约定
- `ui.UIID -> UIShowConfigRegistry[UIID]`
  - 使用 `bundleName + prefabPath` 定位 UI 预制体。
  - 可选 `component` 指定默认控制器组件类型。
  - 可选 `ctrlFactory` 完整接管控制器创建。
- `entityAssetName -> EntityPrefabRegistry[entityAssetName]`
  - 使用 `bundleName + prefabPath` 定位实体预制体。
  - 支持可选 `component` 或 `entityFactory`。
- 资源地址统一语义：
  - 业务层固定传 `bundleName + assetName`。
  - 适配层通过 `LogicalAssetAddressResolver` 或自定义 resolver 映射到引擎真实地址。

## 生产建议
- 网络层建议尽快替换 `JsonNetworkCodec`，接入项目自己的协议封包与心跳策略。
- UI 与实体建议统一维护注册表，避免硬编码路径散落在业务代码里。
- 若项目使用多场景或多根节点，优先通过 `uiGroupName / popupGroupName / entityGroupName` 明确分组职责。
