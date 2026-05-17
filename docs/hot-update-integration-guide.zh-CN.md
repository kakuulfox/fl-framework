# 热更新模块接入文档

## 接入前提

项目需要准备：

- 原生运行环境支持热更新下载和 writable path。
- 每个版本生成 local manifest 与 remote manifest。
- 远端资源和 manifest 放在稳定 CDN 路径下。
- 服务端能够下发当前渠道的 release gate。
- Cocos 项目需要在业务脚本加载前应用 active search paths。

首轮完整适配目标是 Cocos native。浏览器 preview 不具备 Cocos 原生 `native.AssetsManager`，只能走 mock 或业务自定义 backend。

## Cocos 启动期接入

在 Cocos 主入口尽早调用：

```ts
import { applyCocosHotUpdateSearchPaths } from "fl-framework";

applyCocosHotUpdateSearchPaths({
    appId: "godmud",
    channel: "prod"
});
```

这一步必须早于业务脚本加载，否则 active slot 中的新脚本和资源不会覆盖包内版本。

如果希望开启启动自动回滚，可以配置：

```ts
applyCocosHotUpdateSearchPaths({
    appId: "godmud",
    channel: "prod",
    allowAutoRollback: true,
    maxPendingHealthBoots: 2
});
```

## 创建热更新服务

```ts
import { createCocosNativeHotUpdateService } from "fl-framework";
import { game } from "cc";

const updater = createCocosNativeHotUpdateService({
    appId: "godmud",
    channel: "prod",
    localManifestUrl: "project.manifest",
    localVersion: "1.0.0",
    nativeVersion: "100",
    engineVersion: "3.8.8",
    maxConcurrentTask: 6,
    restart: () => game.restart(),
    verifyManifest: async (manifest) => {
        return manifest.channel === "prod";
    },
    verifyAsset: (_path, asset) => {
        return !!asset.md5;
    }
});
```

建议业务把 `appId`、`channel`、`nativeVersion`、`localVersion` 和远端发布配置统一放在 bootstrap config 中，不要散落到 UI 层。

## 进度条接入

```ts
const offProgress = updater.onProgress((progress) => {
    updateProgressBar({
        fileText: `${progress.downloadedFiles}/${progress.totalFiles}`,
        byteText: `${progress.downloadedBytes}/${progress.totalBytes}`,
        percent: progress.percentByBytes || progress.percentByFile,
        currentAsset: progress.currentAssetId,
        speed: progress.speedBytesPerSecond,
        remainingSeconds: progress.estimatedRemainingSeconds,
        retryCount: progress.retryCount,
        resuming: progress.isResuming
    });
});

const offStatus = updater.onStatusChanged((status) => {
    updateHotUpdateStatus(status);
});

const offError = updater.onError((error) => {
    showHotUpdateError(error.message);
});
```

UI 不应该直接依赖 Cocos event code。业务 UI 只消费框架的 `HotUpdateProgress`、`HotUpdateStatus` 和 `HotUpdateErrorInfo`。

## 预更新流程

```ts
const check = await updater.checkForUpdate();

if (check.supported && check.hasUpdate && check.preloadAllowed) {
    const result = await updater.preDownload();
    console.log("preloaded version:", result.versionId);
}
```

预更新完成后不会自动生效。它只保存 ready slot，等待发布后台或游戏服务端显式激活。

## 服务端 release gate 接入

推荐业务服或发布后台下发类似结构：

```json
{
  "phase": "preload",
  "targetVersion": "1.2.4",
  "targetVersionId": "1.2.4_prod_20260517",
  "resumeDownload": true
}
```

客户端统一执行：

```ts
await updater.executeReleaseGate(releaseGate);
```

阶段建议：

- 日常开放预下载：`preload`
- 停服完成或版本开闸：`activate`
- 强制所有玩家进入新资源：`force_activate`
- 紧急撤回：`rollback` 或 `rollback_to_embedded`
- 暂停热更：`disabled`

`activate` 默认只激活本地已下载 ready 版本，适合严格的厂商控制激活。`force_activate` 允许本地缺少版本时先下载再激活。

## 激活与健康确认

```ts
await updater.activateLatestReady();
```

激活后通常需要重启。下次启动完成关键系统自检后，业务应调用：

```ts
await updater.markActiveVersionHealthy();
```

建议健康确认至少放在以下条件之后：

- 主入口脚本加载成功。
- 登录前必要配置加载成功。
- 核心 bundle 或首屏资源加载成功。
- 没有触发严重脚本异常。

如果没有健康确认，启动期可根据 `pendingHealthBoots` 判断是否自动回滚。

## 回滚

回滚到上一版本：

```ts
await updater.rollback();
```

回滚到指定版本：

```ts
const versions = await updater.listVersions();
const target = versions.find((version) => version.version === "1.2.3");

if (target) {
    await updater.rollbackTo(target.versionId);
}
```

回到原生包内置资源：

```ts
await updater.rollbackToEmbedded();
```

不要让业务硬编码猜测 `versionId`。它来自 `preDownload()` 结果或 `listVersions()`。

## manifest 与版本号建议

建议区分：

- `version`：玩家和发布系统看到的资源版本，例如 `1.2.4`。
- `versionId`：客户端本地版本槽 ID，例如 `1.2.4_prod_20260517_1840`。
- `nativeVersion`：原生包版本，例如 Android versionCode、iOS build number 或 Windows 包版本。
- `buildId`：CI 构建流水号。
- `manifestHash`：manifest 内容 hash，用于审计和缓存校验。

推荐 remote manifest 附带业务元信息：

```json
{
  "version": "1.2.4",
  "packageUrl": "https://cdn.example.com/game/prod/1.2.4/",
  "remoteManifestUrl": "https://cdn.example.com/game/prod/1.2.4/project.manifest",
  "remoteVersionUrl": "https://cdn.example.com/game/prod/1.2.4/version.manifest",
  "assets": {},
  "searchPaths": [],
  "flMeta": {
    "appId": "godmud",
    "channel": "prod",
    "versionId": "1.2.4_prod_20260517_1840",
    "nativeVersion": "100",
    "minNativeVersion": "100",
    "buildId": "20260517.1840",
    "preloadAllowed": true,
    "rollbackAllowed": true
  }
}
```

## 本地验证命令

基础检查：

```bash
npx tsc -p tsconfig.json --noEmit
npm run check:adapter
npm run test:regression
npm run build-script:cocos
node examples/cocos/cocos-start-template/scripts/sync-framework.js
npm run check:cocos-template
```

Cocos Windows native 全量热更套件：

```bash
npm run check:cocos-native-hot-update -- --suite full --timeout-ms 300000
```

如果 Creator CLI 无法找到 Visual Studio 编译环境，在 Windows 上先进入 VS Developer 环境再运行：

```bat
call "D:\soft\vs2022\Microsoft Visual Studio\Common7\Tools\VsDevCmd.bat" -arch=x64 -host_arch=x64
npm run check:cocos-native-hot-update -- --suite full --timeout-ms 300000
```

验证报告输出到：

```text
examples/cocos/cocos-start-template/build/fl-hot-update-validation-reports
```
