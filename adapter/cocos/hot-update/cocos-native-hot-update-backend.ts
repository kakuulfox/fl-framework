import { native, sys } from "cc";
import { FLLogger } from "../../../src/base/fl-logger";
import * as hotUpdate from "../../../src/hot-update/index";
import {
    CocosBootVersionManifestSnapshot,
    CocosHotUpdateManifestAsset,
    CocosHotUpdateManifestInfo,
    CocosNativeHotUpdateOptions
} from "./cocos-hot-update-types";
import {
    CocosHotUpdateFileVersionStore,
    joinPath,
    normalizePath
} from "./cocos-hot-update-version-store";

const COCOS_HOT_UPDATE_SEARCH_PATHS_KEY = "HotUpdateSearchPaths";
const COCOS_VERSION_MANIFEST_FILE_NAME = "version.manifest";
const COCOS_TEMP_PACKAGE_SUFFIX = "_temp";
const FL_RELEASE_GATE_FIELD = "flReleaseGate";

/** 远端 version.manifest 的轻量快照。 */
interface CocosVersionManifestSnapshot {
    /** 发布门禁配置。 */
    readonly releaseGate: hotUpdate.HotUpdateReleaseGate | null;
    /** 原始 manifest 数据。 */
    readonly raw: unknown;
    /** 远端 manifest 地址。 */
    readonly url?: string;
    /** 远端 manifest 版本号。 */
    readonly version: string | null;
}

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

        const remoteVersionUrl = this.resolveRemoteVersionManifestUrl();
        const versionManifestSnapshot = this.readProvidedVersionManifestSnapshot(remoteVersionUrl)
            ?? await this.readRemoteVersionManifestSnapshot(remoteVersionUrl);
        const versionOnlyResult = this.tryCheckVersionManifestGate(request, versionManifestSnapshot);
        if (versionOnlyResult) {
            return versionOnlyResult;
        }

        const storagePath = joinPath(this._versionStore.rootPath, "check-cache");
        this.clearCheckCacheStoragePath(storagePath);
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
                    void this.createCheckResult(manager, event, true, request.localVersion, storagePath, versionManifestSnapshot)
                        .then((result) => {
                            this._lastCheckResult = result;
                            settle(() => resolve(result));
                        })
                        .catch((error: unknown) => settle(() => reject(error)));
                    return;
                }

                if (code === native.EventAssetsManager.ALREADY_UP_TO_DATE) {
                    void this.createCheckResult(manager, event, false, request.localVersion, storagePath, versionManifestSnapshot)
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

    applyVersion(version: hotUpdate.HotUpdateVersionInfo, context: hotUpdate.HotUpdateRuntimeApplyContext): void {
        if (!this.isSupported()) {
            return;
        }

        const fileUtils = native.fileUtils;
        const currentSearchPaths = this.sanitizeSearchPaths(fileUtils.getSearchPaths());
        if (context.reason === "rollback") {
            const nextSearchPaths = this.createRollbackSearchPaths(version, currentSearchPaths);
            fileUtils.setSearchPaths(nextSearchPaths);
            this.writeBootSearchPaths(nextSearchPaths);
            fileUtils.purgeCachedEntries?.();
            FLLogger.info(`[framework][cocos][hot-update] rollback version applied: ${version.versionId}`);
            return;
        }

        const nextSearchPaths = this.mergeSearchPaths([...version.searchPaths], currentSearchPaths);
        fileUtils.setSearchPaths(nextSearchPaths);
        this.writeBootSearchPaths(nextSearchPaths);
        fileUtils.purgeCachedEntries?.();
        FLLogger.info(`[framework][cocos][hot-update] version applied: ${version.versionId}`);
    }

    rollbackToEmbedded(_context: hotUpdate.HotUpdateRuntimeApplyContext): void {
        if (!this.isSupported()) {
            return;
        }

        const fileUtils = native.fileUtils;
        const activeSearchPathSet = new Set(
            this._versionStore.listVersionsSync()
                .flatMap((version) => version.searchPaths)
                .map((searchPath) => this.normalizeSearchPathKey(searchPath))
        );
        const nextSearchPaths = this.sanitizeSearchPaths(fileUtils.getSearchPaths())
            .filter((searchPath) => !activeSearchPathSet.has(this.normalizeSearchPathKey(searchPath)));
        fileUtils.setSearchPaths(nextSearchPaths);
        this.clearBootSearchPaths();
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

    private tryCheckVersionManifestGate(
        request: hotUpdate.HotUpdateCheckRequest,
        snapshot: CocosVersionManifestSnapshot | null
    ): hotUpdate.HotUpdateCheckResult | null {
        if (!snapshot || !this.shouldUseVersionManifestOnlyCheck(snapshot.releaseGate)) {
            return null;
        }

        const localVersion = this.readLocalManifestVersion() || request.localVersion || "";
        FLLogger.info(
            `[framework][cocos][hot-update] use version.manifest gate check: phase=${snapshot.releaseGate?.phase ?? "none"}, version=${snapshot.version ?? "-"}`
        );
        return {
            forceUpdate: false,
            hasUpdate: false,
            localVersion,
            manifest: snapshot.version
                ? {
                    channel: this._options.channel,
                    engineVersion: this._options.engineVersion,
                    nativeVersion: this._options.nativeVersion,
                    preloadAllowed: false,
                    rollbackAllowed: true,
                    totalBytes: 0,
                    totalFiles: 0,
                    version: snapshot.version,
                    versionId: null,
                    raw: snapshot.raw
                }
                : undefined,
            preloadAllowed: false,
            releaseGate: snapshot.releaseGate ?? undefined,
            remoteVersion: snapshot.version,
            remoteVersionId: null,
            supported: true,
            totalBytes: 0,
            totalFiles: 0,
            raw: snapshot.raw
        };
    }

    private shouldUseVersionManifestOnlyCheck(gate: hotUpdate.HotUpdateReleaseGate | null): boolean {
        return gate?.phase === "disabled"
            || gate?.phase === "rollback"
            || gate?.phase === "rollback_to_embedded";
    }

    private readLocalManifestVersion(): string {
        const manifest = this.readLocalManifestJson();
        if (!isRecord(manifest)) {
            return "";
        }

        return typeof manifest.version === "string" ? manifest.version : "";
    }

    private readProvidedVersionManifestSnapshot(expectedUrl: string | null): CocosVersionManifestSnapshot | null {
        const source = this._options.versionManifestSnapshot;
        const snapshot = typeof source === "function" ? source() : source;
        if (!snapshot || typeof snapshot !== "object") {
            return null;
        }
        if (typeof snapshot.url === "string" && expectedUrl && !manifestUrlsEqual(snapshot.url, expectedUrl)) {
            return null;
        }

        const raw = this.resolveSnapshotRaw(snapshot);
        if (!isRecord(raw)) {
            return null;
        }

        const result = {
            releaseGate: this.normalizeReleaseGate(snapshot.releaseGate ?? raw[FL_RELEASE_GATE_FIELD]),
            raw,
            url: snapshot.url,
            version: typeof snapshot.version === "string"
                ? snapshot.version
                : typeof raw.version === "string"
                    ? raw.version
                    : null
        };
        FLLogger.info(`[framework][cocos][hot-update] reuse boot version.manifest snapshot: ${result.version ?? "-"}`);
        return result;
    }

    private resolveSnapshotRaw(snapshot: CocosBootVersionManifestSnapshot): unknown {
        if (isRecord(snapshot.raw)) {
            return snapshot.raw;
        }
        if (typeof snapshot.text === "string" && snapshot.text.length > 0) {
            try {
                return JSON.parse(snapshot.text);
            } catch {
                return null;
            }
        }

        return snapshot.raw;
    }

    private async readRemoteVersionManifestSnapshot(remoteVersionUrl = this.resolveRemoteVersionManifestUrl()): Promise<CocosVersionManifestSnapshot | null> {
        if (!remoteVersionUrl) {
            return null;
        }

        try {
            const raw = await this.downloadJson(this.appendCacheBuster(remoteVersionUrl));
            if (!isRecord(raw)) {
                return null;
            }

            return {
                releaseGate: this.normalizeReleaseGate(raw[FL_RELEASE_GATE_FIELD]),
                raw,
                url: remoteVersionUrl,
                version: typeof raw.version === "string" ? raw.version : null
            };
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] read remote version.manifest before native check failed", error);
            return null;
        }
    }

    private resolveRemoteVersionManifestUrl(): string | null {
        const manifest = this.readLocalManifestJson();
        if (!isRecord(manifest)) {
            return null;
        }

        return typeof manifest.remoteVersionUrl === "string" && manifest.remoteVersionUrl.length > 0
            ? manifest.remoteVersionUrl
            : null;
    }

    private readLocalManifestJson(): unknown {
        if (!this.isSupported()) {
            return null;
        }

        const manifestPath = this.resolveLocalManifestUrl();
        if (!native.fileUtils.isFileExist(manifestPath)) {
            return null;
        }

        try {
            return JSON.parse(native.fileUtils.getStringFromFile(manifestPath) || "null");
        } catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update] read local manifest failed: ${manifestPath}`, error);
            return null;
        }
    }

    private appendCacheBuster(url: string): string {
        const separator = url.includes("?") ? "&" : "?";
        return `${url}${separator}_t=${this.now()}`;
    }

    private downloadJson(url: string): Promise<unknown> {
        const XhrCtor = globalThis.XMLHttpRequest;
        if (typeof XhrCtor !== "function") {
            return Promise.resolve(null);
        }

        return new Promise((resolve, reject) => {
            let xhr: XMLHttpRequest;
            try {
                xhr = new XhrCtor();
                xhr.open("GET", url, true);
                xhr.timeout = 10000;
                xhr.onload = () => {
                    if (xhr.status !== 0 && (xhr.status < 200 || xhr.status >= 300)) {
                        reject(new Error(`Download version manifest failed: ${xhr.status} ${xhr.statusText}`));
                        return;
                    }

                    try {
                        resolve(JSON.parse(xhr.responseText || "null"));
                    } catch (error) {
                        reject(error);
                    }
                };
                xhr.onerror = () => reject(new Error("Download version manifest network error."));
                xhr.ontimeout = () => reject(new Error("Download version manifest timeout."));
                xhr.onabort = () => reject(new Error("Download version manifest aborted."));
                xhr.send();
            } catch (error) {
                reject(error);
            }
        });
    }

    private async createCheckResult(
        manager: native.AssetsManager,
        event: native.EventAssetsManager,
        hasUpdate: boolean,
        fallbackLocalVersion: string | undefined,
        storagePath: string,
        versionManifestSnapshot: CocosVersionManifestSnapshot | null
    ): Promise<hotUpdate.HotUpdateCheckResult> {
        const localManifest = manager.getLocalManifest();
        const remoteManifest = manager.getRemoteManifest();
        const nativeVersionManifestGate = this.readReleaseGateFromVersionManifest(storagePath);
        const snapshot = nativeVersionManifestGate || versionManifestSnapshot
            ? versionManifestSnapshot
            : await this.readRemoteVersionManifestSnapshot();
        const releaseGate = nativeVersionManifestGate
            ?? snapshot?.releaseGate
            ?? null;
        const localVersion = safeManifestVersion(localManifest) || fallbackLocalVersion || "";
        const remoteVersion = hasUpdate
            ? safeManifestVersion(remoteManifest) || snapshot?.version || null
            : snapshot?.version ?? (localVersion || null);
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
            releaseGate: releaseGate ?? undefined,
            preloadAllowed: manifestInfo?.preloadAllowed ?? true,
            remoteVersion,
            remoteVersionId: null,
            supported: true,
            totalBytes: manifestInfo?.totalBytes ?? 0,
            totalFiles: manifestInfo?.totalFiles ?? 0,
            raw: event
        };
    }

    private readReleaseGateFromVersionManifest(storagePath: string): hotUpdate.HotUpdateReleaseGate | null {
        if (!this.isSupported()) {
            return null;
        }

        const versionManifestPath = joinPath(this.resolveTempStoragePath(storagePath), COCOS_VERSION_MANIFEST_FILE_NAME);
        if (!native.fileUtils.isFileExist(versionManifestPath)) {
            return null;
        }

        try {
            const raw = JSON.parse(native.fileUtils.getStringFromFile(versionManifestPath) || "null");
            return this.normalizeReleaseGate(isRecord(raw) ? raw[FL_RELEASE_GATE_FIELD] : null);
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] read release gate from version.manifest failed", error);
            return null;
        }
    }

    private resolveTempStoragePath(storagePath: string): string {
        return `${normalizePath(storagePath).replace(/\/+$/, "")}${COCOS_TEMP_PACKAGE_SUFFIX}`;
    }

    private clearCheckCacheStoragePath(storagePath: string): void {
        if (!this.isSupported()) {
            return;
        }

        const normalizedStoragePath = normalizePath(storagePath).replace(/\/+$/, "");
        const normalizedRootPath = normalizePath(this._versionStore.rootPath).replace(/\/+$/, "");
        if (!normalizedStoragePath.startsWith(`${normalizedRootPath}/`)) {
            return;
        }

        try {
            this.removeRuntimeSearchPath(normalizedStoragePath);
            if (native.fileUtils.isDirectoryExist(normalizedStoragePath)) {
                native.fileUtils.removeDirectory(normalizedStoragePath);
            } else if (native.fileUtils.isFileExist(normalizedStoragePath)) {
                native.fileUtils.removeFile(normalizedStoragePath);
            }
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] clear check cache failed", error);
        }
    }

    private normalizeReleaseGate(raw: unknown): hotUpdate.HotUpdateReleaseGate | null {
        if (!isRecord(raw)) {
            return null;
        }

        const phase = typeof raw.phase === "string" ? raw.phase : "";
        if (!isHotUpdateReleasePhase(phase)) {
            return null;
        }

        return {
            allowDownloadOnActivate: typeof raw.allowDownloadOnActivate === "boolean"
                ? raw.allowDownloadOnActivate
                : undefined,
            appliesToVersionIds: normalizeStringList(raw.appliesToVersionIds),
            appliesToVersions: normalizeStringList(raw.appliesToVersions),
            id: typeof raw.id === "string" ? raw.id : undefined,
            once: typeof raw.once === "boolean" ? raw.once : undefined,
            phase,
            resumeDownload: typeof raw.resumeDownload === "boolean" ? raw.resumeDownload : undefined,
            targetVersion: typeof raw.targetVersion === "string" ? raw.targetVersion : undefined,
            targetVersionId: typeof raw.targetVersionId === "string" ? raw.targetVersionId : undefined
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

    private createRollbackSearchPaths(
        version: hotUpdate.HotUpdateVersionInfo,
        currentSearchPaths: readonly string[]
    ): string[] {
        const versionSearchPaths = this.createVersionSearchPathChain(version);
        const embeddedSearchPaths = this.filterEmbeddedSearchPaths(currentSearchPaths);
        return this.mergeSearchPaths(versionSearchPaths, embeddedSearchPaths);
    }

    private createVersionSearchPathChain(version: hotUpdate.HotUpdateVersionInfo): string[] {
        const versions = this._versionStore.listVersionsSync()
            .filter((candidate) => candidate.versionId === version.versionId
                || (candidate.createdAt < version.createdAt
                    && candidate.status !== "broken"
                    && candidate.health !== "broken"))
            .sort((left, right) => right.createdAt - left.createdAt);
        return this.mergeSearchPaths([...version.searchPaths], versions.flatMap((candidate) => candidate.searchPaths));
    }

    private filterEmbeddedSearchPaths(searchPaths: readonly string[]): string[] {
        const managedSearchPathKeys = new Set(
            this._versionStore.listVersionsSync()
                .flatMap((version) => version.searchPaths)
                .map((searchPath) => this.normalizeSearchPathKey(searchPath))
        );
        return this.sanitizeSearchPaths(searchPaths)
            .filter((searchPath) => !managedSearchPathKeys.has(this.normalizeSearchPathKey(searchPath)));
    }

    private sanitizeSearchPaths(searchPaths: readonly string[]): string[] {
        const sanitized: string[] = [];
        for (const searchPath of searchPaths) {
            const normalized = normalizePath(searchPath);
            if (!normalized || this.isTransientSearchPath(normalized) || sanitized.includes(normalized)) {
                continue;
            }

            sanitized.push(normalized);
        }

        return sanitized;
    }

    private removeRuntimeSearchPath(searchPath: string): void {
        const fileUtils = native.fileUtils;
        const removedSearchPathKey = this.normalizeSearchPathKey(searchPath);
        const nextSearchPaths = this.sanitizeSearchPaths(fileUtils.getSearchPaths())
            .filter((item) => this.normalizeSearchPathKey(item) !== removedSearchPathKey);
        if (nextSearchPaths.length === fileUtils.getSearchPaths().length) {
            return;
        }

        fileUtils.setSearchPaths(nextSearchPaths);
        this.writeBootSearchPaths(nextSearchPaths);
        fileUtils.purgeCachedEntries?.();
    }

    private isTransientSearchPath(searchPath: string): boolean {
        const normalized = normalizePath(searchPath).replace(/\/+$/, "");
        const rootPath = normalizePath(this._versionStore.rootPath).replace(/\/+$/, "");
        if (!normalized.startsWith(`${rootPath}/`)) {
            return false;
        }

        const relativePath = normalized.slice(rootPath.length + 1);
        return relativePath === "check-cache"
            || relativePath.startsWith("check-cache/")
            || relativePath.split("/").some((segment) => segment.endsWith(COCOS_TEMP_PACKAGE_SUFFIX));
    }

    private normalizeSearchPathKey(searchPath: string): string {
        return normalizePath(searchPath).replace(/\/+$/, "");
    }

    private writeBootSearchPaths(searchPaths: readonly string[]): void {
        try {
            sys.localStorage?.setItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY, JSON.stringify(this.sanitizeSearchPaths(searchPaths)));
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] write boot search paths failed", error);
        }
    }

    private clearBootSearchPaths(): void {
        try {
            sys.localStorage?.removeItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY);
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] clear boot search paths failed", error);
        }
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

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function manifestUrlsEqual(left: string, right: string): boolean {
    return normalizeManifestUrlForCompare(left) === normalizeManifestUrlForCompare(right);
}

function normalizeManifestUrlForCompare(value: string): string {
    try {
        const parsed = new URL(value, "http://fl-framework.local");
        parsed.searchParams.delete("_t");
        parsed.hash = "";
        if (parsed.origin === "http://fl-framework.local") {
            return `${parsed.pathname}${parsed.search}`;
        }

        return parsed.toString();
    } catch {
        return value
            .replace(/([?&])_t=[^&]*&?/, (_match, prefix: string) => prefix === "?" ? "?" : "&")
            .replace(/[?&]$/, "");
    }
}

function isHotUpdateReleasePhase(value: string): value is hotUpdate.HotUpdateReleasePhase {
    return value === "disabled"
        || value === "preload"
        || value === "activate"
        || value === "force_activate"
        || value === "rollback"
        || value === "rollback_to_embedded";
}

function normalizeStringList(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) {
        return undefined;
    }

    const result = value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    return result.length > 0 ? result : undefined;
}
