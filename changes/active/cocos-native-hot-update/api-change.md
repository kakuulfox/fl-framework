---
name: cocos-native-hot-update-api-change
title: "Cocos 原生热更新 API 草案"
status: draft
created: 2026-05-16
---

# Cocos 原生热更新 API 草案

## 1. 导出入口

第一轮只从 Cocos profile 暴露：

```ts
export * from "./hot-update/cocos-hot-update-types";
export * from "./hot-update/cocos-hot-update-boot";
export * from "./hot-update/cocos-native-hot-update-service";
```

最终通过：

- `adapter/cocos/index.ts`
- `src/entries/fl-framework.cocos.ts`
- `fl-framework/profiles/cocos`

对外可见。

## 2. 创建服务

```ts
export function createCocosNativeHotUpdateService(
    options: CocosNativeHotUpdateOptions
): CocosNativeHotUpdateService;
```

```ts
export interface CocosNativeHotUpdateOptions {
    appId: string;
    channel: string;
    localManifestUrl: string;
    updateRootUrl?: string;
    storageRoot?: string;
    nativeVersion?: string;
    engineVersion?: string;
    maxVersionsToKeep?: number;
    maxConcurrentTask?: number;
    retryFailedAssets?: boolean;
    restart?: () => void | Promise<void>;
    versionCompare?: (localVersion: string, remoteVersion: string) => number;
    verifyAsset?: (path: string, asset: CocosHotUpdateManifestAsset) => boolean;
    verifyManifest?: (manifest: CocosHotUpdateManifestInfo) => boolean | Promise<boolean>;
    now?: () => number;
}
```

## 3. 服务接口

```ts
export interface CocosNativeHotUpdateService {
    readonly status: CocosHotUpdateStatus;

    checkForUpdate(): Promise<CocosHotUpdateCheckResult>;
    preDownload(): Promise<CocosHotUpdateDownloadResult>;
    downloadAndActivate(): Promise<CocosHotUpdateActivationResult>;

    activate(versionId: string): Promise<CocosHotUpdateActivationResult>;
    activateLatestReady(): Promise<CocosHotUpdateActivationResult>;

    rollback(): Promise<CocosHotUpdateRollbackResult>;
    rollbackTo(versionId: string): Promise<CocosHotUpdateRollbackResult>;
    rollbackToEmbedded(): Promise<CocosHotUpdateRollbackResult>;

    resume(): Promise<CocosHotUpdateDownloadResult>;
    markActiveVersionHealthy(): Promise<void>;

    executeReleaseGate(gate: CocosHotUpdateReleaseGate): Promise<CocosHotUpdateReleaseGateResult>;

    listVersions(): Promise<CocosHotUpdateVersionInfo[]>;
    getActiveVersion(): Promise<CocosHotUpdateVersionInfo | null>;
    getLatestReadyVersion(): Promise<CocosHotUpdateVersionInfo | null>;

    onStatusChanged(handler: CocosHotUpdateStatusHandler): () => void;
    onProgress(handler: CocosHotUpdateProgressHandler): () => void;
    onError(handler: CocosHotUpdateErrorHandler): () => void;

    dispose(): void;
}
```

## 3.1 发布门控

```ts
export interface CocosHotUpdateReleaseGate {
    phase: "disabled" | "preload" | "activate" | "force_activate" | "rollback" | "rollback_to_embedded";
    targetVersion?: string;
    targetVersionId?: string;
    allowDownloadOnActivate?: boolean;
    resumeDownload?: boolean;
}
```

语义：
- `preload`：检查并预下载目标版本，只写 ready slot，不写 active。
- `activate`：只激活本地已存在的 ready 版本，缺失时返回 waiting。
- `force_activate`：本地没有 ready 版本时允许先下载再激活。
- `rollback`：回滚到 previous 或指定本地版本槽。
- `rollback_to_embedded`：回到包体内置资源。

## 4. 启动前 API

```ts
export function applyCocosHotUpdateSearchPaths(options: CocosHotUpdateBootOptions): CocosHotUpdateBootResult;
```

```ts
export interface CocosHotUpdateBootOptions {
    appId: string;
    channel: string;
    storageRoot?: string;
    allowAutoRollback?: boolean;
    maxPendingHealthBoots?: number;
}
```

```ts
export interface CocosHotUpdateBootResult {
    applied: boolean;
    activeVersionId: string | null;
    searchPaths: string[];
    rolledBack: boolean;
    reason?: string;
}
```

## 5. 状态与进度

```ts
export type CocosHotUpdateStatus =
    | "unsupported"
    | "idle"
    | "checking"
    | "up_to_date"
    | "update_available"
    | "downloading"
    | "candidate_ready"
    | "activating"
    | "active_pending_health"
    | "active_healthy"
    | "download_failed"
    | "rolling_back"
    | "failed";
```

```ts
export type CocosHotUpdatePhase =
    | "check_version"
    | "download_manifest"
    | "download_assets"
    | "retry_failed_assets"
    | "verify"
    | "activate"
    | "rollback";
```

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

## 6. 结果对象

```ts
export interface CocosHotUpdateCheckResult {
    hasUpdate: boolean;
    localVersion: string;
    remoteVersion: string | null;
    remoteVersionId: string | null;
    totalFiles: number;
    totalBytes: number;
    forceUpdate: boolean;
    preloadAllowed: boolean;
}
```

```ts
export interface CocosHotUpdateDownloadResult {
    versionId: string;
    version: string;
    totalFiles: number;
    totalBytes: number;
    resumed: boolean;
    failedAssets: string[];
}
```

```ts
export interface CocosHotUpdateActivationResult {
    activeVersionId: string;
    previousVersionId: string | null;
    restartRequired: boolean;
}
```

```ts
export interface CocosHotUpdateRollbackResult {
    activeVersionId: string | null;
    rolledBackFrom: string | null;
    embedded: boolean;
    restartRequired: boolean;
}
```

## 7. 版本信息

```ts
export interface CocosHotUpdateVersionInfo {
    versionId: string;
    version: string;
    status: "embedded" | "candidate" | "ready" | "active" | "previous" | "broken";
    channel: string;
    nativeVersion: string | null;
    engineVersion: string | null;
    manifestHash: string;
    totalFiles: number;
    totalBytes: number;
    downloadedFiles: number;
    downloadedBytes: number;
    searchPaths: string[];
    createdAt: number;
    activatedAt: number | null;
    lastUsedAt: number | null;
    health: "unknown" | "pending" | "healthy" | "broken";
}
```

## 8. 兼容性说明

- `applyCocosHotUpdateSearchPaths()` 必须在 Cocos 加载业务脚本前调用。
- Runtime Service 可以在框架 bootstrap 后创建，也可以由项目启动流程独立创建。
- 第一轮 API 不承诺 Web 和小游戏平台可用；非 native 平台返回 `unsupported`。
- `restart` 由业务注入，避免框架硬编码 `game.restart()`。
- UI 只消费进度和状态，不依赖 Cocos 原生事件码。
