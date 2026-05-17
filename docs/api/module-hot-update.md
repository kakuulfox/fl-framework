---
name: module-hot-update
title: "hot-update 模块 API"
tags: ["api", "module", "hot-update"]
---

# hot-update Module API

## 详细文档

- [热更新模块框架侧功能设计](../hot-update-framework-design.zh-CN.md)
- [热更新模块接入文档](../hot-update-integration-guide.zh-CN.md)
- [热更新模块商业化能力评估与优化清单](../hot-update-commercial-readiness.zh-CN.md)

## 项目

- **项目名称**：fl-framework
- **模块名**：hot-update
- **模块路径**：src/hot-update

## 对外接口

框架侧统一导出 `hotUpdate` 命名空间：

```ts
import { hotUpdate } from "fl-framework";
```

关键接口：

- `FLHotUpdateService`：统一热更新服务，负责检查、预下载、激活、回滚、恢复下载和健康确认。
- `HotUpdateBackend`：引擎后端协议，由 Cocos / Unity / Godot adapter 实现。
- `HotUpdateVersionStore`：版本槽存储协议，负责 active / previous / ready / broken 等状态持久化。
- `HotUpdateProgress`：UI 可直接消费的进度模型，包含文件数、字节数、当前资源、速度和断点恢复状态。
- `HotUpdateVersionInfo`：版本槽信息，包含版本、manifest hash、搜索路径、健康状态和下载统计。
- `HotUpdateReleaseGate`：服务端发布门控模型，用于表达预下载、激活、强制激活和回滚策略。

## Cocos profile 扩展

Cocos profile 额外导出：

```ts
import {
    applyCocosHotUpdateSearchPaths,
    createCocosNativeHotUpdateService
} from "fl-framework";
```

- `applyCocosHotUpdateSearchPaths(options)`：启动前读取 active slot 并应用 Cocos search paths。
- `createCocosNativeHotUpdateService(options)`：创建使用 `native.AssetsManager` 的热更新服务。

## 典型流程

启动前：

```ts
applyCocosHotUpdateSearchPaths({
    appId: "godmud",
    channel: "prod"
});
```

运行时预更新：

```ts
const updater = createCocosNativeHotUpdateService({
    appId: "godmud",
    channel: "prod",
    localManifestUrl: "project.manifest",
    restart: () => game.restart()
});

updater.onProgress((progress) => {
    // progress.downloadedFiles / progress.totalFiles
    // progress.downloadedBytes / progress.totalBytes
    // progress.percentByBytes
});

const check = await updater.checkForUpdate();
if (check.hasUpdate) {
    await updater.preDownload();
}
```

服务端发布门控：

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
```

`preload` 只下载 ready slot，不生效；`activate` 只激活本地已存在的 ready 版本；`force_activate` 可在未预下载时先下载再激活。

激活和回滚：

```ts
await updater.activateLatestReady();
await updater.rollback();
await updater.rollbackTo(version.versionId);
await updater.rollbackToEmbedded();
```

## 依赖关系

- 上游依赖：`base`、adapter 文件系统能力、引擎原生下载能力。
- 下游调用方：项目启动脚本、热更新 UI、GM 工具、诊断面板。
- 共享依赖：Cocos 后端依赖 `native.AssetsManager` 与 `native.fileUtils`。

## 测试要求

- 单元测试：服务状态机、版本槽、健康确认和回滚。
- 集成测试：Cocos native stub 下的下载事件映射和 search paths 应用。
- 真机验证：Cocos native 断网恢复、失败资源重试、预更新不生效、激活重启后生效、坏版本回滚。
