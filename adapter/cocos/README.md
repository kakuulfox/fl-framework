# Cocos 适配器

`adapter/cocos` 现在的定位是可直接接入 Cocos Creator 项目的适配层，而不是示意模板。

## 能力清单
- `bootstrap/`：一键完成 `asset / objectPool / ui / entity / network` 模块装配。
- `asset/`：支持 `resources` 与自定义 bundle 资源加载，并支持注入 `bundleResolver` 与统一语义 `addressResolver`。
- `ui/`：支持 `UIShowConfigRegistry`，支持 `uiKind / layer / maskPolicy / modalPolicy / closePolicy`，支持按配置选择自定义 `component` 或 `ctrlFactory`，其中 `component` 可直接填写 `ccclass` 字符串名。
- `entity/`：支持 `EntityPrefabRegistry`，并将业务 `entityAssetName` 映射为真实 `bundle + prefabPath` 后加载；`component` 同样支持 `ccclass` 字符串名。
- `network/`：提供可用的 JSON 编解码默认实现，也允许项目注入自定义 `NetworkCodec`。

## 快速接入
```ts
import { bootstrapCocosFramework } from "fl-framework";

const context = bootstrapCocosFramework({
    uiRoot,
    hudRoot,
    popupRoot,
    overlayRoot,
    toastRoot,
    entityRoot,
    uiConfigs: {
        1001: {
            bundleName: "ui",
            prefabPath: "main/main-ui",
            uiKind: "page",
            layer: "Page",
            component: "MainUICtrl"
        },
        2001: {
            bundleName: "ui",
            prefabPath: "popup/confirm",
            uiKind: "popup",
            layer: "Popup",
            maskPolicy: {
                enabled: true,
                opacity: 196,
                color: "#08111D",
                blockInput: true
            },
            modalPolicy: {
                enabled: true,
                affectLayers: ["Page", "HUD"],
                pauseBelow: true,
                suspendHeavyEffectsBelow: true
            },
            closePolicy: {
                closeOnMaskTap: true
            },
            component: "ConfirmPopupUICtrl"
        }
    },
    entityPrefabs: {
        monster_001: {
            bundleName: "entity",
            prefabPath: "monster/monster-001",
            component: "MonsterEntity"
        }
    },
    pageGroupName: "Page",
    hudGroupName: "HUD",
    popupGroupName: "Popup",
    overlayGroupName: "Overlay",
    toastGroupName: "Toast",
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
  - 可选 `component` 指定默认控制器组件类型，既可以传构造器，也可以直接传 `@ccclass` 名称字符串。
  - 可选 `ctrlFactory` 完整接管控制器创建。
- `uiRoot / hudRoot / popupRoot / overlayRoot / toastRoot`
  - 推荐直接使用五层 root。
  - `uiRoot` 仍兼容作为 `PageRoot`。
  - 未传入的层会按兼容规则回退到已有 root。
- `UIShowConfigRegistry`
  - `uiKind` 决定语义类型。
  - `layer` 决定默认打开层。
  - `maskPolicy / modalPolicy / closePolicy` 用于治理弹窗遮罩、跨层暂停和关闭行为。
- `entityAssetName -> EntityPrefabRegistry[entityAssetName]`
  - 使用 `bundleName + prefabPath` 定位实体预制体。
  - 支持可选 `component` 或 `entityFactory`，其中 `component` 也可直接使用 `@ccclass` 名称字符串。
  - 资源地址统一语义：
  - 业务层固定传 `bundleName + assetName`。
  - 适配层通过 `LogicalAssetAddressResolver` 或自定义 resolver 映射到引擎真实地址。

## 组件配置建议
- 优先级建议：
  - 第一优先：Prefab 根节点自带组件，配置表只写 `bundleName + prefabPath`
  - 第二优先：配置 `component: "YourCtrl"`，用 `ccclass` 字符串减少导入
  - 第三优先：配置 `component: YourCtrlClass`，保留强类型构造器模式
- 如果使用字符串模式：
  - 组件脚本必须已加载
  - 组件类必须带 `@ccclass("YourCtrl")`
  - UI 控制器必须继承 `CocosUICtrl`
  - 实体控制器必须继承 `CocosEntity`

## Popup 试点建议
- popup prefab 推荐固定成 `PopupRoot -> Mask -> Panel -> Content`
- `Mask` 只负责遮罩显示、输入阻断和点击关闭
- `Panel` 不直接绑定关闭逻辑
- 业务控制器继承 `CocosUICtrl` 后，可直接从 `this.createContext` 读取当前 `layer / maskPolicy / modalPolicy / closePolicy`

常用辅助函数：

```ts
import { applyMaskVisual, bindMaskClose, ensureMaskNode } from "fl-framework";

const maskNode = ensureMaskNode(this.node, "Mask");
applyMaskVisual(maskNode, this.createContext?.maskPolicy, this.node);
bindMaskClose(maskNode, () => {
    this.closeSelf();
}, this.createContext?.closePolicy, this.createContext?.maskPolicy);
```

## 宿主层返回键接线
- `closeTopmostResponsiveCocosUI(...)`
  - 适合宿主层统一处理 `ESC / BackKey`
  - 会按调用方提供的 `groupScanOrder` 从上到下扫描当前最上层界面
  - 优先读取界面运行时 `closePolicy`，没有时再回退到静态 `UIShowConfigRegistry`

```ts
import { closeTopmostResponsiveCocosUI } from "fl-framework";

input.on(Input.EventType.KEY_DOWN, (event: EventKeyboard) => {
    if (event.keyCode === KeyCode.ESCAPE) {
        closeTopmostResponsiveCocosUI({
            uiModule: context.uiModule,
            groupScanOrder: ["Overlay", "Popup", "Page", "HUD", "Toast"],
            trigger: "escape",
            uiConfigRegistry: STARTER_UI_CONFIGS,
            closeUserData: {
                source: "HostRuntime",
                trigger: "escape"
            }
        });
    }
});
```

## 生产建议
- 网络层建议尽快替换 `JsonNetworkCodec`，接入项目自己的协议封包与心跳策略。
- UI 与实体建议统一维护注册表，避免硬编码路径散落在业务代码里。
- 若项目使用多场景或多根节点，优先通过 `pageGroupName / hudGroupName / popupGroupName / overlayGroupName / toastGroupName / entityGroupName` 明确分组职责。

## 原生热更新接入

Cocos profile 提供框架统一热更新协议的 Cocos 原生后端。框架侧负责 `check / preDownload / activate / rollback / resume`、版本槽、进度和健康确认；Cocos adapter 负责映射到 `native.AssetsManager`、`native.fileUtils` 和 writable path。

启动前必须尽早应用已激活版本的 search paths，通常放在 Cocos 主入口加载业务脚本之前：

```ts
import { applyCocosHotUpdateSearchPaths } from "fl-framework";

applyCocosHotUpdateSearchPaths({
    appId: "godmud",
    channel: "prod"
});
```

运行时创建更新服务：

```ts
import { createCocosNativeHotUpdateService } from "fl-framework";
import { game } from "cc";

const updater = createCocosNativeHotUpdateService({
    appId: "godmud",
    channel: "prod",
    localManifestUrl: "project.manifest",
    restart: () => game.restart(),
    maxConcurrentTask: 6
});

updater.onProgress((progress) => {
    // progress.downloadedFiles / progress.totalFiles
    // progress.downloadedBytes / progress.totalBytes
    // progress.percentByBytes
});
```

预更新下载完成后不会立即生效，适合“提前下载、停服后统一开闸”的发布方式：

```ts
const check = await updater.checkForUpdate();
if (check.hasUpdate) {
    await updater.preDownload();
}
```

需要生效时由业务服或发布后台下发激活门控，再激活并重启：

```ts
await updater.activateLatestReady();
```

如果希望把服务端发布阶段交给框架统一执行，可以使用 release gate：

```ts
await updater.executeReleaseGate({
    phase: "preload",
    targetVersion: "1.2.4",
    resumeDownload: true
});

await updater.executeReleaseGate({
    phase: "activate",
    targetVersion: "1.2.4",
    allowDownloadOnActivate: false
});

await updater.executeReleaseGate({
    phase: "force_activate",
    targetVersion: "1.2.4",
    allowDownloadOnActivate: true
});
```

`activate` 表示只激活本地已存在的 ready 版本；`force_activate` 表示本地没有 ready 版本时允许先下载再激活。

回滚支持上一个版本、指定版本或内置包：

```ts
await updater.rollback();
await updater.rollbackTo("1.2.3_20260516");
await updater.rollbackToEmbedded();
```

`rollbackTo()` 的参数是本地版本槽 `versionId`，可以通过 `preDownload()` 返回值或 `listVersions()` 查询，不要求业务硬编码。

资源对比与文件级增量下载由 Cocos manifest / `native.AssetsManager` 执行；版本槽、预更新隔离、激活、回滚、进度聚合和健康确认由框架协议层治理。断点续传依赖 Cocos 原生临时下载状态与服务端范围请求支持。

## TypeScript 说明
- Cocos Creator `3.8.7` 的引擎声明与部分外部类型声明在示例工程里会产生额外的库检查噪音。
- 示例工程当前建议在自身 `tsconfig.json` 中启用 `"skipLibCheck": true`，然后执行：

```bash
npx tsc -p tsconfig.json --noEmit
```

- 这项配置的目标是隔离外部声明噪音，优先保证项目接入代码与业务脚本的类型检查稳定可用。
