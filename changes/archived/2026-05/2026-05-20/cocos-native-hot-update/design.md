---
name: cocos-native-hot-update-design
title: "Cocos 原生端热更新模块设计"
status: design_ready
created: 2026-05-16
---

# Cocos 原生端热更新模块设计

## 1. 设计定位

热更新模块的职责不是替代 `asset` 模块加载资源，而是在原生启动链路上治理“哪些文件版本应该被 Cocos 搜索路径优先命中”。

因此它分成三层：

1. 框架协议层：定义 `HotUpdateService`、`HotUpdateBackend`、`HotUpdateVersionStore`、`HotUpdateProgress`、`HotUpdateVersionInfo` 等稳定协议。
2. 启动前层：在 Cocos 加载业务脚本和资源前读取已激活版本，把 search paths 写入 `native.fileUtils`。
3. 运行时后端层：在游戏运行后由 Cocos backend 检查版本、下载差异文件、准备候选版本、激活版本或回滚版本。

最终实现应由框架协议层承载热更新生命周期、状态机、版本槽、预更新、激活、回滚、发布门控、进度事件和诊断模型；adapter 只负责执行当前引擎的真实检查、下载、校验、搜索路径切换和文件系统操作。

第一轮可以先落在 `adapter/cocos/hot-update/` 验证能力，但 API 和类型命名应按未来可上移到 `src/hot-update` 的方式设计，避免把 Cocos `native.AssetsManager` 原始事件直接暴露给业务。

## 2. Cocos 原生约束

- 只在 `NATIVE` 平台启用；Web、小游戏和 Editor Preview 默认返回 unsupported。
- Cocos Creator 3.x 的原生热更新入口是 `native.AssetsManager` 和 manifest。
- `AssetsManager` 能根据 local/remote manifest 对比版本与文件项，只下载需要更新的文件。
- `EventAssetsManager` 提供字节进度、文件进度、总字节数、总文件数、当前 asset id、错误码和是否恢复下载的信息。
- `AssetsManager` 支持 `downloadFailedAssets()`，可以重新下载失败资源。
- Cocos 的 search paths 必须在业务脚本加载前应用；只在 `bootstrapCocosFramework()` 之后改 search paths 不足以稳定更新脚本层。

这意味着框架不能把热更新做成普通资源 helper。它必须有一个很小的 boot helper，给 Cocos main 启动入口或构建钩子调用。

## 3. 架构分层

### 3.1 Boot Helper

建议文件：`adapter/cocos/hot-update/cocos-hot-update-boot.ts`

职责：
- 读取本地 `active.json`。
- 校验 active slot 是否存在、状态是否可用、搜索路径是否非空。
- 将 active slot search paths 追加到 `native.fileUtils` 的 search paths 前部。
- 提供 `clearActiveSearchPaths()` 或 `rollbackToEmbeddedOnBootFailure()` 辅助能力。

Boot Helper 不依赖 `FLFrameworkLaunch`、UI、asset module 或任何业务模块。

### 3.2 Framework Protocol

建议后续文件：`src/hot-update/*`

职责：
- 定义跨引擎统一的检查、预下载、激活、回滚、恢复下载、健康确认和查询 API。
- 定义统一进度模型和错误模型。
- 定义版本槽状态、健康状态和清理策略。
- 只依赖抽象 `HotUpdateBackend`，不直接依赖 Cocos、Unity 或 Godot。

### 3.3 Runtime Service / Backend

建议文件：`adapter/cocos/hot-update/cocos-native-hot-update-service.ts`

职责：
- 管理 `native.AssetsManager` 实例生命周期。
- 执行 `checkUpdate()`、`preDownload()`、`downloadAndActivate()`、`activate(versionId)`、`rollback()`。
- 将 Cocos 原始事件转换为框架稳定事件。
- 维护版本槽元数据和健康状态。
- 通过回调或事件输出 UI 可消费的进度模型。
- 失败时保留可恢复状态，允许继续下载或回滚。

### 3.4 Version Store

建议文件：`adapter/cocos/hot-update/cocos-hot-update-version-store.ts`

职责：
- 管理 writable path 下的版本槽。
- 读写 `active.json`、`history.json`、`slots/<versionId>/state.json`。
- 清理过期槽，保留内置包、当前 active、previous、candidate 和配置的最近 N 个 ready 版本。
- 提供 slot 状态查询，供诊断面板或业务 GM 工具使用。

### 3.5 Manifest Protocol

建议文件：`adapter/cocos/hot-update/cocos-hot-update-manifest.ts`

职责：
- 定义框架扩展字段。
- 校验 manifest 的 app/channel/nativeVersion/engineVersion 兼容性。
- 计算版本 ID、manifest hash、资源总大小和文件数。
- 提供签名、hash 和降级保护扩展点。

### 3.6 Diagnostics Bridge

第一轮不新增核心 diagnostics 模块 API，但 service 应向 `RuntimeProfilerModule.recordTimelineEvent()` 写入关键事件：
- check_start / check_complete
- download_start / download_progress / download_complete
- activate_pending / activate_complete
- rollback_start / rollback_complete
- update_failed / resume_detected

## 4. 存储结构

建议根目录：

```text
<writablePath>/fl-framework-hot-update/<appId>/<channel>/
  active.json
  history.json
  slots/
    1.2.3_20260516_abcd1234/
      state.json
      project.manifest
      version.manifest
      remote-assets/
      temp/
    1.2.4_20260517_ef901234/
      state.json
      project.manifest
      version.manifest
      remote-assets/
      temp/
```

`active.json` 示例：

```json
{
  "activeVersionId": "1.2.4_20260517_ef901234",
  "previousVersionId": "1.2.3_20260516_abcd1234",
  "activatedAt": 1778940000000,
  "requiresHealthCheck": true,
  "searchPaths": [
    "/writable/fl-framework-hot-update/game/prod/slots/1.2.4_20260517_ef901234/remote-assets/"
  ]
}
```

`state.json` 示例：

```json
{
  "versionId": "1.2.4_20260517_ef901234",
  "version": "1.2.4",
  "manifestHash": "ef901234",
  "status": "ready",
  "channel": "prod",
  "nativeVersion": "100",
  "engineVersion": "3.8",
  "totalFiles": 126,
  "totalBytes": 43892013,
  "downloadedFiles": 126,
  "downloadedBytes": 43892013,
  "createdAt": 1778939000000,
  "lastUsedAt": null,
  "health": "unknown"
}
```

## 5. Manifest 约定

继续兼容 Cocos 原生 manifest 字段：

- `packageUrl`
- `remoteManifestUrl`
- `remoteVersionUrl`
- `version`
- `assets`
- `searchPaths`

框架扩展字段建议挂在 `flMeta` 下：

```json
{
  "flMeta": {
    "appId": "godmud",
    "channel": "prod",
    "nativeVersion": "100",
    "minNativeVersion": "100",
    "engineVersion": "3.8",
    "manifestHash": "ef901234",
    "buildId": "20260516.1",
    "rollbackAllowed": true,
    "forceUpdate": false,
    "preloadAllowed": true,
    "releaseNotesUrl": "https://cdn.example.com/godmud/releases/1.2.4.json",
    "signature": "base64-signature"
  }
}
```

第一轮增量更新定义为文件级增量：比较 manifest 中每个 asset 的 `md5`、`size` 和 `path`，只下载新增或变化的文件。二进制 patch、压缩包级 patch 和资源分组 patch 留作后续增强。

## 6. 状态机

```text
idle
  -> checking
  -> up_to_date
  -> update_available
  -> downloading
  -> candidate_ready
  -> activating
  -> active_pending_health
  -> active_healthy

downloading
  -> download_failed
  -> resuming
  -> candidate_ready

active_pending_health
  -> active_healthy
  -> rollback_required
  -> rolling_back
  -> active_healthy | embedded_active
```

关键语义：
- `candidate_ready` 表示文件下载完成，但没有写入 active search paths。
- `active_pending_health` 表示版本已激活并重启，但业务还没有调用 `markActiveVersionHealthy()`。
- 如果连续启动失败或健康确认超时，下一次 boot 可自动回滚到 previous slot。

## 7. 核心流程

### 7.1 App 启动

1. Cocos main 入口尽早调用 `applyCocosHotUpdateSearchPaths(options)`。
2. Boot Helper 读取 `active.json`。
3. 如果 active slot 有效，把 active search paths 放到 Cocos search paths 前部。
4. 正常加载业务脚本和资源。
5. 游戏进入安全状态后调用 `service.markActiveVersionHealthy()`。

### 7.2 检查更新

1. Runtime Service 创建 `native.AssetsManager(localManifestUrl, candidateStoragePath)`。
2. 设置版本比较函数、校验函数、事件回调和并发数。
3. 调用 `checkUpdate()`。
4. 收到 `NEW_VERSION_FOUND` 后输出 `update_available`，并读取远程 manifest 元数据。
5. 收到 `ALREADY_UP_TO_DATE` 后输出 `up_to_date`。

### 7.3 预更新

1. 业务调用 `preDownload()`。
2. Service 使用 candidate slot 作为 storage path。
3. 下载差异文件到 candidate slot。
4. 下载完成后写入 candidate slot 的 `state.json`，状态为 `ready` 或 `candidate_ready`。
5. 不写 `active.json`，不改 search paths，不重启。

真实项目也可以让登录服或配置服下发发布门控，并由 `executeReleaseGate()` 统一执行：

```text
preload        -> 只下载目标版本，不生效
activate       -> 只激活本地已存在的 ready 版本
force_activate -> 本地缺失 ready 版本时先下载再激活
rollback       -> 回滚到 previous 或指定本地版本槽
```

这让“提前预下载”和“停服后统一开闸激活”成为显式策略，而不是客户端下次登录自动生效。

### 7.4 激活预更新版本

1. 业务调用 `activate(versionId)` 或 `activateLatestReady()`。
2. Service 校验 candidate slot 完整性和 manifest 兼容性。
3. 写 `active.json`，记录 previous active。
4. 标记 `requiresHealthCheck = true`。
5. 调用业务传入的 restart handler，通常是 `game.restart()`。

### 7.5 普通下载并激活

`downloadAndActivate()` 等价于：

```text
checkUpdate -> download candidate -> activate candidate -> restart
```

该流程适合强制更新或进入游戏前更新。

### 7.6 回滚

回滚入口：
- `rollback()`：回到 previous slot。
- `rollbackTo(versionId)`：回到指定 ready slot。
- `rollbackToEmbedded()`：清空 active search paths，使用包体内置资源。

回滚只改 `active.json` 和 history，不删除当前坏版本。坏版本标记为 `broken`，等待清理策略处理。

### 7.7 断点续传和失败恢复

失败策略：
- 网络中断或文件失败时保留 candidate slot 和 Cocos 临时下载状态。
- 再次调用 `resume()` 或 `downloadFailedAssets()` 继续失败资产。
- 当远程 manifestHash 变化时，放弃旧 candidate，重新创建 slot。
- 当本地 temp 状态损坏时，清理 candidate slot 后重新下载。

服务端必须支持范围请求和稳定文件 URL，否则断点续传只能退化为重下失败文件。

## 8. 进度模型

框架输出统一进度对象：

```ts
export interface CocosHotUpdateProgress {
    phase: CocosHotUpdatePhase;
    downloadedFiles: number;
    totalFiles: number;
    downloadedBytes: number;
    totalBytes: number;
    percentByFile: number;
    percentByBytes: number;
    currentAssetId: string;
    speedBytesPerSecond: number;
    estimatedRemainingSeconds: number | null;
    isResuming: boolean;
    retryCount: number;
}
```

UI 进度条建议：
- 主进度使用 `percentByBytes`。
- 文件数显示为 `downloadedFiles / totalFiles`。
- 总大小显示 `downloadedBytes / totalBytes`。
- 当 `totalBytes` 为 0 时回退到 `percentByFile`。
- 当 `isResuming` 为 true 时显示“继续下载”语义，但文案由业务 UI 决定。

## 9. Public API 草案

运行时创建：

```ts
const hotUpdate = createCocosNativeHotUpdateService({
    appId: "godmud",
    channel: "prod",
    localManifestUrl: "project.manifest",
    updateRootUrl: "https://cdn.example.com/godmud/prod/",
    restart: () => game.restart(),
    maxVersionsToKeep: 3,
    maxConcurrentTask: 6
});
```

预更新：

```ts
hotUpdate.onProgress((progress) => {
    // 业务 UI 消费 progress.downloadedFiles / totalFiles / totalBytes / percentByBytes
});

const check = await hotUpdate.checkForUpdate();
if (check.hasUpdate) {
    await hotUpdate.preDownload();
}
```

激活：

```ts
await hotUpdate.activateLatestReady();
```

回滚：

```ts
await hotUpdate.rollback();
await hotUpdate.rollbackTo("1.2.3_20260516_abcd1234");
await hotUpdate.rollbackToEmbedded();
```

启动前：

```ts
applyCocosHotUpdateSearchPaths({
    appId: "godmud",
    channel: "prod"
});
```

## 10. 与现有模块的关系

- 与 `asset` 模块：热更新负责文件版本和搜索路径，`asset` 模块负责运行时资源 ownership、加载和释放。两者不能合并。
- 与 `ui` 模块：热更新只输出 progress/status，不提供固定 UI。
- 与 `diagnostics` 模块：热更新写 timeline 和资源版本状态，诊断面板可以消费。
- 与 `entries` 模块：Cocos profile 导出 hot-update API，core profile 不导出 Cocos native 能力。
- 与 `bootstrapCocosFramework()`：bootstrap 可以选择把 service 放入 context，但 search paths 生效必须在 bootstrap 之前完成。

## 11. 服务端发布约束

- 版本目录必须不可变：同一个 version/manifestHash 下的文件不能覆盖写。
- 先上传资源文件，再上传 `project.manifest`，最后上传 `version.manifest`。
- manifest 建议禁用缓存或使用很短缓存；资源文件可以长缓存。
- 必须支持 HTTPS。
- 建议支持 `Accept-Ranges`，否则断点续传能力会退化。
- CDN 不得压缩或改写二进制资源内容，否则 hash 校验会失败。
- prod、staging、dev 渠道必须使用不同路径或 channel 字段强隔离。

## 12. 风险与处理

- 脚本更新不生效：要求 boot helper 在 Cocos 加载业务脚本前应用 search paths。
- 坏版本启动崩溃：用 pending health + previous slot 自动回滚。
- 预更新污染当前版本：candidate slot 与 active slot 完全隔离，激活前不写 search paths。
- 降级攻击或串渠道：manifest 校验 channel、nativeVersion、engineVersion、signature 和 monotonic version。
- 下载过程网络不稳：保留 temp/candidate，允许 resume 和 failed assets retry。
- 资源清理误删：清理策略必须保护 embedded、active、previous、candidate、ready keep-N。

## 13. 首轮实现切片

1. 类型与事件模型：`cocos-hot-update-types.ts`。
2. 版本槽存储：`cocos-hot-update-version-store.ts`。
3. Boot Helper：`cocos-hot-update-boot.ts`。
4. Runtime Service：`cocos-native-hot-update-service.ts`。
5. Manifest 校验与版本比较：`cocos-hot-update-manifest.ts`。
6. Cocos profile 导出：`adapter/cocos/index.ts`。
7. README 示例和 native 接入说明。
8. Stub 测试和真实 Cocos native 验证清单。

## 14. 参考

- Cocos Creator 3.8 Hot Update Manager 官方文档: https://docs.cocos.com/creator/3.8/manual/zh/advanced-topics/hot-update-manager.html
- 本仓库 `lib/cc.d.ts` 中 `native.AssetsManager` / `native.EventAssetsManager` 类型声明
- 本仓库 `adapter/cocos/README.md` 和 Cocos adapter 当前接入边界
