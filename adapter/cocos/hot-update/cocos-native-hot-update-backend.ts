import { native } from "cc";
import { FLLogger, hotUpdate } from "../../../src/fl-framework-core";
import {
    CocosHotUpdateManifestAsset,
    CocosHotUpdateManifestInfo,
    CocosNativeHotUpdateOptions
} from "./cocos-hot-update-types";
import {
    CocosHotUpdateFileVersionStore,
    joinPath,
    normalizePath
} from "./cocos-hot-update-version-store";

/**
 * Cocos 原生热更新后端配置。
 */
export interface CocosNativeHotUpdateBackendOptions extends CocosNativeHotUpdateOptions {
    /** 版本槽存储实例。 */
    readonly versionStore: CocosHotUpdateFileVersionStore;
}

export class CocosNativeHotUpdateBackend implements hotUpdate.HotUpdateBackend {
    private readonly _options: CocosNativeHotUpdateBackendOptions;
    private readonly _versionStore: CocosHotUpdateFileVersionStore;
    private _manager: native.AssetsManager | null = null;
    private _lastCheckResult: hotUpdate.HotUpdateCheckResult | null = null;

    constructor(options: CocosNativeHotUpdateBackendOptions) {
        this._options = options;
        this._versionStore = options.versionStore;
    }

    async checkForUpdate(request: hotUpdate.HotUpdateCheckRequest): Promise<hotUpdate.HotUpdateCheckResult> {
        if (!this.isSupported()) {
            return this.createUnsupportedCheckResult(request.localVersion);
        }

        const storagePath = joinPath(this._versionStore.rootPath, "check-cache");
        const manager = this.createManager(storagePath);
        this._manager = manager;
        return new Promise<hotUpdate.HotUpdateCheckResult>((resolve, reject) => {
            let settled = false;
            const settle = (runner: () => void): void => {
                if (settled) {
                    return;
                }
                settled = true;
                manager.setEventCallback(() => undefined);
                runner();
            };

            manager.setEventCallback((event) => {
                const code = event.getEventCode();
                if (code === native.EventAssetsManager.ERROR_NO_LOCAL_MANIFEST
                    || code === native.EventAssetsManager.ERROR_DOWNLOAD_MANIFEST
                    || code === native.EventAssetsManager.ERROR_PARSE_MANIFEST) {
                    settle(() => reject(this.createEventError("Check hot update failed.", event)));
                    return;
                }

                if (code === native.EventAssetsManager.NEW_VERSION_FOUND) {
                    void this.createCheckResult(manager, event, true, request.localVersion)
                        .then((result) => {
                            this._lastCheckResult = result;
                            settle(() => resolve(result));
                        })
                        .catch((error: unknown) => settle(() => reject(error)));
                    return;
                }

                if (code === native.EventAssetsManager.ALREADY_UP_TO_DATE) {
                    void this.createCheckResult(manager, event, false, request.localVersion)
                        .then((result) => {
                            this._lastCheckResult = result;
                            settle(() => resolve(result));
                        })
                        .catch((error: unknown) => settle(() => reject(error)));
                }
            });

            manager.checkUpdate();
        });
    }

    async downloadUpdate(
        request: hotUpdate.HotUpdateDownloadRequest,
        reportProgress: hotUpdate.HotUpdateProgressReporter
    ): Promise<hotUpdate.HotUpdateDownloadResult> {
        return this.runUpdate(request, reportProgress, false);
    }

    async resumeUpdate(
        request: hotUpdate.HotUpdateDownloadRequest,
        reportProgress: hotUpdate.HotUpdateProgressReporter
    ): Promise<hotUpdate.HotUpdateDownloadResult> {
        return this.runUpdate(request, reportProgress, true);
    }

    applyVersion(version: hotUpdate.HotUpdateVersionInfo): void {
        if (!this.isSupported()) {
            return;
        }

        const fileUtils = native.fileUtils;
        const currentSearchPaths = fileUtils.getSearchPaths();
        const nextSearchPaths = this.mergeSearchPaths([...version.searchPaths], currentSearchPaths);
        fileUtils.setSearchPaths(nextSearchPaths);
        fileUtils.purgeCachedEntries?.();
        FLLogger.info(`[framework][cocos][hot-update] version applied: ${version.versionId}`);
    }

    rollbackToEmbedded(): void {
        if (!this.isSupported()) {
            return;
        }

        const fileUtils = native.fileUtils;
        const activeSearchPathSet = new Set(
            this._versionStore.listVersionsSync()
                .flatMap((version) => version.searchPaths)
        );
        const nextSearchPaths = fileUtils.getSearchPaths().filter((searchPath) => !activeSearchPathSet.has(searchPath));
        fileUtils.setSearchPaths(nextSearchPaths);
        fileUtils.purgeCachedEntries?.();
        FLLogger.info("[framework][cocos][hot-update] rollback to embedded search paths");
    }

    dispose(): void {
        this._manager?.setEventCallback(() => undefined);
        this._manager = null;
    }

    private async runUpdate(
        request: hotUpdate.HotUpdateDownloadRequest,
        reportProgress: hotUpdate.HotUpdateProgressReporter,
        resumeOnly: boolean
    ): Promise<hotUpdate.HotUpdateDownloadResult> {
        if (!this.isSupported()) {
            throw new Error("Cocos native hot update is unsupported in current runtime.");
        }

        const versionId = request.versionId;
        const storagePath = this._versionStore.resolveSlotRoot(versionId);
        const manager = this.createManager(storagePath);
        this._manager = manager;
        return new Promise<hotUpdate.HotUpdateDownloadResult>((resolve, reject) => {
            const failedAssets = new Set<string>();
            const startedAt = this.now();
            let retryCount = 0;
            let settled = false;
            const settle = (runner: () => void): void => {
                if (settled) {
                    return;
                }
                settled = true;
                manager.setEventCallback(() => undefined);
                runner();
            };

            manager.setEventCallback((event) => {
                const code = event.getEventCode();
                if (code === native.EventAssetsManager.UPDATE_PROGRESSION
                    || code === native.EventAssetsManager.ASSET_UPDATED) {
                    reportProgress(this.createProgress(event, retryCount, startedAt));
                    return;
                }

                if (code === native.EventAssetsManager.ERROR_UPDATING) {
                    const assetId = event.getAssetId();
                    if (assetId) {
                        failedAssets.add(assetId);
                    }
                    reportProgress(this.createProgress(event, retryCount, startedAt));
                    return;
                }

                if (code === native.EventAssetsManager.UPDATE_FINISHED) {
                    settle(() => resolve(this.createDownloadResult(manager, event, request, storagePath, failedAssets)));
                    return;
                }

                if (code === native.EventAssetsManager.UPDATE_FAILED) {
                    if (this._options.retryFailedAssets !== false && retryCount === 0) {
                        retryCount++;
                        manager.downloadFailedAssets();
                        return;
                    }

                    settle(() => reject(this.createEventError("Hot update download failed.", event)));
                    return;
                }

                if (code === native.EventAssetsManager.ERROR_NO_LOCAL_MANIFEST
                    || code === native.EventAssetsManager.ERROR_DOWNLOAD_MANIFEST
                    || code === native.EventAssetsManager.ERROR_PARSE_MANIFEST
                    || code === native.EventAssetsManager.ERROR_DECOMPRESS) {
                    settle(() => reject(this.createEventError("Hot update failed.", event)));
                }
            });

            void resumeOnly;
            manager.update();
        });
    }

    private createManager(storagePath: string): native.AssetsManager {
        const manager = new native.AssetsManager(
            this.resolveLocalManifestUrl(),
            storagePath,
            this._options.versionCompare ?? defaultVersionCompare
        );
        manager.setVersionCompareHandle(this._options.versionCompare ?? defaultVersionCompare);
        if (this._options.maxConcurrentTask && this._options.maxConcurrentTask > 0) {
            manager.setMaxConcurrentTask(this._options.maxConcurrentTask);
        }
        if (this._options.verifyAsset) {
            manager.setVerifyCallback((path, asset) => this._options.verifyAsset?.(path, toManifestAsset(asset)) ?? true);
        }

        return manager;
    }

    private resolveLocalManifestUrl(): string {
        const localManifestUrl = this._options.localManifestUrl;
        const fileUtils = native.fileUtils as typeof native.fileUtils & {
            fullPathForFilename?: (filename: string) => string;
        };
        try {
            return fileUtils.fullPathForFilename?.(localManifestUrl) || localManifestUrl;
        } catch {
            return localManifestUrl;
        }
    }

    private async createCheckResult(
        manager: native.AssetsManager,
        event: native.EventAssetsManager,
        hasUpdate: boolean,
        fallbackLocalVersion?: string
    ): Promise<hotUpdate.HotUpdateCheckResult> {
        const localManifest = manager.getLocalManifest();
        const remoteManifest = manager.getRemoteManifest();
        const localVersion = safeManifestVersion(localManifest) || fallbackLocalVersion || "";
        const remoteVersion = hasUpdate ? safeManifestVersion(remoteManifest) || null : localVersion || null;
        const manifestInfo: CocosHotUpdateManifestInfo | undefined = remoteVersion
            ? {
                channel: this._options.channel,
                engineVersion: this._options.engineVersion,
                nativeVersion: this._options.nativeVersion,
                preloadAllowed: true,
                rollbackAllowed: true,
                searchPaths: safeManifestSearchPaths(remoteManifest),
                totalBytes: this.readTotalBytes(event, manager),
                totalFiles: this.readTotalFiles(event, manager),
                version: remoteVersion,
                versionId: null
            }
            : undefined;

        if (hasUpdate && manifestInfo && this._options.verifyManifest) {
            const valid = await this._options.verifyManifest(manifestInfo);
            if (!valid) {
                throw new Error(`Hot update remote manifest rejected: ${remoteVersion}`);
            }
        }

        return {
            forceUpdate: manifestInfo?.forceUpdate ?? false,
            hasUpdate,
            localVersion,
            manifest: manifestInfo,
            preloadAllowed: manifestInfo?.preloadAllowed ?? true,
            remoteVersion,
            remoteVersionId: null,
            supported: true,
            totalBytes: manifestInfo?.totalBytes ?? 0,
            totalFiles: manifestInfo?.totalFiles ?? 0,
            raw: event
        };
    }

    private createDownloadResult(
        manager: native.AssetsManager,
        event: native.EventAssetsManager,
        request: hotUpdate.HotUpdateDownloadRequest,
        storagePath: string,
        failedAssets: Set<string>
    ): hotUpdate.HotUpdateDownloadResult {
        const localManifest = manager.getLocalManifest();
        const version = safeManifestVersion(localManifest)
            || request.checkResult?.remoteVersion
            || request.versionId;
        const totalFiles = this.readTotalFiles(event, manager);
        const totalBytes = this.readTotalBytes(event, manager);
        const downloadedFiles = this.readDownloadedFiles(event, manager);
        const downloadedBytes = this.readDownloadedBytes(event, manager);
        const searchPaths = this.resolveSearchPaths(localManifest, storagePath);
        return {
            downloadedBytes,
            downloadedFiles,
            failedAssets: Array.from(failedAssets),
            manifest: {
                channel: this._options.channel,
                engineVersion: this._options.engineVersion,
                nativeVersion: this._options.nativeVersion,
                searchPaths,
                totalBytes,
                totalFiles,
                version,
                versionId: request.versionId
            },
            manifestHash: request.checkResult?.manifest?.manifestHash ?? "",
            raw: event,
            resumed: event.isResuming() || request.mode === "resume",
            searchPaths,
            totalBytes,
            totalFiles,
            version,
            versionId: request.versionId
        };
    }

    private createProgress(event: native.EventAssetsManager, retryCount: number, startedAt: number): hotUpdate.HotUpdateProgress {
        const downloadedBytes = event.getDownloadedBytes();
        const totalBytes = event.getTotalBytes();
        const downloadedFiles = event.getDownloadedFiles();
        const totalFiles = event.getTotalFiles();
        const elapsedSeconds = Math.max((this.now() - startedAt) / 1000, 0.001);
        const speedBytesPerSecond = downloadedBytes > 0 ? downloadedBytes / elapsedSeconds : 0;
        const remainingBytes = Math.max(totalBytes - downloadedBytes, 0);
        return {
            currentAssetId: event.getAssetId() || "",
            downloadedBytes,
            downloadedFiles,
            estimatedRemainingSeconds: speedBytesPerSecond > 0 && remainingBytes > 0 ? remainingBytes / speedBytesPerSecond : null,
            isResuming: event.isResuming(),
            percentByBytes: normalizeProgress(event.getPercent(), downloadedBytes, totalBytes),
            percentByFile: normalizeProgress(event.getPercentByFile(), downloadedFiles, totalFiles),
            phase: retryCount > 0 ? "retry_failed_assets" : "download_assets",
            retryCount,
            speedBytesPerSecond,
            totalBytes,
            totalFiles
        };
    }

    private resolveSearchPaths(manifest: native.Manifest, storagePath: string): string[] {
        const manifestSearchPaths = safeManifestSearchPaths(manifest);
        const resolved = manifestSearchPaths.map((searchPath) => this.resolveSearchPath(searchPath, storagePath));
        if (resolved.length === 0) {
            resolved.push(normalizePath(storagePath));
        }

        return this.mergeSearchPaths(resolved, []);
    }

    private resolveSearchPath(searchPath: string, storagePath: string): string {
        const normalized = normalizePath(searchPath);
        if (isAbsoluteSearchPath(normalized)) {
            return normalized;
        }

        return joinPath(storagePath, normalized);
    }

    private mergeSearchPaths(updateSearchPaths: string[], currentSearchPaths: string[]): string[] {
        const merged: string[] = [];
        for (const searchPath of [...updateSearchPaths, ...currentSearchPaths]) {
            if (searchPath && !merged.includes(searchPath)) {
                merged.push(searchPath);
            }
        }

        return merged;
    }

    private createUnsupportedCheckResult(localVersion?: string): hotUpdate.HotUpdateCheckResult {
        return {
            forceUpdate: false,
            hasUpdate: false,
            localVersion: localVersion ?? "",
            preloadAllowed: false,
            remoteVersion: null,
            remoteVersionId: null,
            supported: false,
            totalBytes: 0,
            totalFiles: 0
        };
    }

    private createEventError(message: string, event: native.EventAssetsManager): Error {
        const details = [
            message,
            `code=${event.getEventCode()}`,
            event.getAssetId() ? `asset=${event.getAssetId()}` : "",
            event.getMessage() ? `message=${event.getMessage()}` : "",
            event.getCURLECode() ? `curle=${event.getCURLECode()}` : "",
            event.getCURLMCode() ? `curlm=${event.getCURLMCode()}` : ""
        ].filter((item) => item.length > 0);
        return new Error(details.join(", "));
    }

    private readTotalBytes(event: native.EventAssetsManager, manager: native.AssetsManager): number {
        return event.getTotalBytes() || manager.getTotalBytes() || 0;
    }

    private readDownloadedBytes(event: native.EventAssetsManager, manager: native.AssetsManager): number {
        return event.getDownloadedBytes() || manager.getDownloadedBytes() || 0;
    }

    private readTotalFiles(event: native.EventAssetsManager, manager: native.AssetsManager): number {
        return event.getTotalFiles() || manager.getTotalFiles() || 0;
    }

    private readDownloadedFiles(event: native.EventAssetsManager, manager: native.AssetsManager): number {
        return event.getDownloadedFiles() || manager.getDownloadedFiles() || 0;
    }

    private isSupported(): boolean {
        return !!native?.AssetsManager && !!native?.fileUtils;
    }

    private now(): number {
        return this._options.now?.() ?? Date.now();
    }
}

function defaultVersionCompare(localVersion: string, remoteVersion: string): number {
    const left = splitVersion(localVersion);
    const right = splitVersion(remoteVersion);
    const length = Math.max(left.length, right.length);
    for (let index = 0; index < length; index++) {
        const leftPart = left[index] ?? 0;
        const rightPart = right[index] ?? 0;
        if (leftPart !== rightPart) {
            return rightPart > leftPart ? -1 : 1;
        }
    }

    return 0;
}

function splitVersion(version: string): number[] {
    return version
        .split(/[._-]/g)
        .map((part) => Number.parseInt(part, 10))
        .map((part) => Number.isFinite(part) ? part : 0);
}

function normalizeProgress(rawPercent: number, current: number, total: number): number {
    if (Number.isFinite(rawPercent) && rawPercent > 0) {
        const normalized = rawPercent > 1 ? rawPercent / 100 : rawPercent;
        return clamp01(normalized);
    }
    if (total > 0) {
        return clamp01(current / total);
    }

    return 0;
}

function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

function safeManifestVersion(manifest: native.Manifest | null | undefined): string {
    try {
        return manifest?.getVersion?.() ?? "";
    } catch {
        return "";
    }
}

function safeManifestSearchPaths(manifest: native.Manifest | null | undefined): string[] {
    try {
        return manifest?.getSearchPaths?.() ? [...manifest.getSearchPaths()] : [];
    } catch {
        return [];
    }
}

function toManifestAsset(asset: native.ManifestAsset): CocosHotUpdateManifestAsset {
    return {
        compressed: asset.compressed,
        downloadState: asset.downloadState,
        md5: asset.md5,
        path: asset.path,
        size: asset.size
    };
}

function isAbsoluteSearchPath(path: string): boolean {
    return path.startsWith("/")
        || path.startsWith("@")
        || /^[a-zA-Z]:\//.test(path)
        || /^https?:\/\//.test(path);
}
