import { native, sys } from "cc";
import { FLLogger } from "../../../src/base/fl-logger";
import * as hotUpdate from "../../../src/hot-update/index";
import {
    CocosBootVersionManifestSnapshot,
    CocosHotUpdateFileUtils,
    CocosHotUpdateManifestAsset,
    CocosHotUpdateManifestInfo,
    CocosHotUpdateBackendKind,
    CocosJsHotUpdateDownloadResponse,
    CocosJsHotUpdateDownloader,
    CocosJsHotUpdateOptions
} from "./cocos-hot-update-types";
import {
    CocosHotUpdateFileVersionStore,
    joinPath,
    normalizePath,
    resolveCocosHotUpdateFileUtils,
    sanitizePathSegment
} from "./cocos-hot-update-version-store";

const COCOS_HOT_UPDATE_SEARCH_PATHS_KEY = "HotUpdateSearchPaths";
const COCOS_JS_HOT_UPDATE_RAW_TYPE = "cocos-js-hot-update";
const COCOS_PROJECT_MANIFEST_FILE_NAME = "project.manifest";
const COCOS_VERSION_MANIFEST_FILE_NAME = "version.manifest";
const COCOS_DOWNLOAD_STATE_FILE_NAME = "download-state.json";
const COCOS_TEMP_PACKAGE_SUFFIX = "_temp";
const COCOS_NATIVE_DOWNLOAD_TEMP_SUFFIX = ".fl-download";
const FL_RELEASE_GATE_FIELD = "flReleaseGate";
const DEFAULT_TIMEOUT_MS = 15000;

type CocosRawAssetInfo = {
    readonly compressed?: boolean;
    readonly md5?: string;
    readonly path?: string;
    readonly size?: number;
};

type CocosProjectManifestRaw = {
    readonly assets?: Record<string, CocosRawAssetInfo>;
    readonly packageUrl?: string;
    readonly remoteManifestUrl?: string;
    readonly remoteVersionUrl?: string;
    readonly searchPaths?: readonly string[];
    readonly version?: string;
    readonly [FL_RELEASE_GATE_FIELD]?: unknown;
};

type CocosVersionManifestRaw = {
    readonly packageUrl?: string;
    readonly remoteManifestUrl?: string;
    readonly remoteVersionUrl?: string;
    readonly version?: string;
    readonly [FL_RELEASE_GATE_FIELD]?: unknown;
};

type CocosLocalManifestSnapshot = {
    readonly activeVersion: hotUpdate.HotUpdateVersionInfo | null;
    readonly assets: ReadonlyMap<string, CocosHotUpdateManifestAsset>;
    readonly manifest: CocosProjectManifestRaw | null;
    readonly manifestPath: string | null;
    readonly version: string;
    readonly versionId: string | null;
};

type CocosJsHotUpdatePlanAsset = {
    readonly asset: CocosHotUpdateManifestAsset;
    readonly id: string;
    readonly relativePath: string;
    readonly size: number;
    readonly url: string;
};

type CocosJsHotUpdateDownloadPlan = {
    readonly assets: readonly CocosJsHotUpdatePlanAsset[];
    readonly totalBytes: number;
    readonly totalFiles: number;
};

type CocosJsHotUpdateCheckSnapshot = {
    readonly backend: CocosHotUpdateBackendKind;
    readonly local: CocosLocalManifestSnapshot;
    readonly manifestHash: string;
    readonly packageUrl: string;
    readonly plan: CocosJsHotUpdateDownloadPlan;
    readonly projectManifest: CocosProjectManifestRaw;
    readonly projectManifestText: string;
    readonly releaseGate: hotUpdate.HotUpdateReleaseGate | null;
    readonly searchPaths: readonly string[];
    readonly type: typeof COCOS_JS_HOT_UPDATE_RAW_TYPE;
    readonly versionManifest: CocosVersionManifestRaw;
    readonly versionManifestText: string;
};

type CocosJsHotUpdateDownloadState = {
    readonly completedAssets: readonly string[];
    readonly complete?: boolean;
    readonly manifestHash: string;
    readonly plan: readonly CocosJsHotUpdatePlanAsset[];
    readonly updatedAt: number;
    readonly version: string;
    readonly versionId: string;
};

type CocosProvidedVersionManifestSnapshot = {
    readonly releaseGate: hotUpdate.HotUpdateReleaseGate | null;
    readonly remoteVersion: string | null;
    readonly versionManifest: CocosVersionManifestRaw;
    readonly versionManifestText: string;
};

/**
 * Cocos 纯 JS 热更新后端配置。
 */
export interface CocosJsHotUpdateBackendOptions extends CocosJsHotUpdateOptions {
    /** 版本槽存储实例。 */
    readonly versionStore: CocosHotUpdateFileVersionStore;
}

export class CocosJsHotUpdateBackend implements hotUpdate.HotUpdateBackend {
    private readonly _options: CocosJsHotUpdateBackendOptions;
    private readonly _versionStore: CocosHotUpdateFileVersionStore;
    private readonly _fileUtils: CocosHotUpdateFileUtils;
    private readonly _downloader: CocosJsHotUpdateDownloader;
    private _binaryFileIoSupported: boolean | null = null;

    constructor(options: CocosJsHotUpdateBackendOptions) {
        this._options = options;
        this._versionStore = options.versionStore;
        this._fileUtils = options.fileUtils ?? resolveCocosHotUpdateFileUtils();
        this._downloader = options.downloader ?? new DefaultCocosJsHotUpdateDownloader();
    }

    async checkForUpdate(request: hotUpdate.HotUpdateCheckRequest): Promise<hotUpdate.HotUpdateCheckResult> {
        if (!this.isSupported()) {
            return this.createUnsupportedCheckResult(request.localVersion);
        }

        await this.repairInterruptedSlots();

        const local = await this.readLocalManifestSnapshot(request);
        const remoteVersionUrl = local.manifest?.remoteVersionUrl;
        if (!remoteVersionUrl) {
            throw new Error("Cocos JS hot update local manifest does not contain remoteVersionUrl.");
        }

        const providedVersionManifest = this.readProvidedVersionManifestSnapshot(remoteVersionUrl);
        const versionManifestText = providedVersionManifest?.versionManifestText
            ?? await this.downloadText(this.withCacheBuster(remoteVersionUrl));
        const versionManifest = providedVersionManifest?.versionManifest
            ?? parseJsonObject<CocosVersionManifestRaw>(versionManifestText, "version.manifest");
        const releaseGate = providedVersionManifest?.releaseGate
            ?? this.normalizeReleaseGate(versionManifest[FL_RELEASE_GATE_FIELD]);
        const remoteVersion = providedVersionManifest?.remoteVersion
            ?? (typeof versionManifest.version === "string" ? versionManifest.version : null);

        if (this.shouldUseVersionManifestOnlyCheck(releaseGate)) {
            return this.createVersionOnlyCheckResult(request, local, versionManifest, versionManifestText, releaseGate);
        }

        const readProjectManifest = this.shouldReadProjectManifest(local, remoteVersion, releaseGate);
        this.writeDebugTrace("js_check_project_manifest_decision", {
            activeVersion: local.activeVersion
                ? {
                    health: local.activeVersion.health,
                    status: local.activeVersion.status,
                    version: local.activeVersion.version,
                    versionId: local.activeVersion.versionId
                }
                : null,
            gate: releaseGate
                ? {
                    appliesToVersionIds: releaseGate.appliesToVersionIds ?? [],
                    appliesToVersions: releaseGate.appliesToVersions ?? [],
                    id: releaseGate.id ?? null,
                    phase: releaseGate.phase,
                    targetVersion: releaseGate.targetVersion ?? null,
                    targetVersionId: releaseGate.targetVersionId ?? null
                }
                : null,
            gateApplies: releaseGate ? this.releaseGateAppliesToLocalVersion(local, releaseGate) : null,
            localManifestPath: local.manifestPath,
            localVersion: local.version,
            localVersionId: local.versionId,
            readProjectManifest,
            remoteVersion,
            targetAlreadyActive: releaseGate ? this.isReleaseGateTargetAlreadyActive(local, releaseGate) : null,
            targetKnownActive: releaseGate ? this.isReleaseGateTargetKnownActive(releaseGate) : null,
            versions: this._versionStore.listVersionsSync().map((version) => ({
                health: version.health,
                status: version.status,
                version: version.version,
                versionId: version.versionId
            }))
        });
        if (!readProjectManifest) {
            return this.createNoUpdateCheckResult(request, local, versionManifest, versionManifestText, releaseGate);
        }

        const remoteProjectUrl = this.resolveRemoteProjectManifestUrl(local.manifest, versionManifest);
        const projectManifestText = await this.downloadText(this.withCacheBuster(remoteProjectUrl));
        const projectManifest = parseJsonObject<CocosProjectManifestRaw>(projectManifestText, "project.manifest");
        const packageUrl = this.resolvePackageUrl(projectManifest, versionManifest);
        const plan = this.createDownloadPlan(local, projectManifest, packageUrl);
        const manifestHash = md5(projectManifestText);
        const remoteProjectVersion = typeof projectManifest.version === "string"
            ? projectManifest.version
            : remoteVersion ?? "";
        const searchPaths = this.resolveSearchPaths(projectManifest, this._versionStore.resolveSlotRoot(
            sanitizePathSegment(remoteProjectVersion || manifestHash || "candidate")
        ));
        const manifestInfo: CocosHotUpdateManifestInfo = {
            channel: this._options.channel,
            engineVersion: this._options.engineVersion,
            manifestHash,
            nativeVersion: this._options.nativeVersion,
            preloadAllowed: true,
            rollbackAllowed: true,
            searchPaths,
            totalBytes: plan.totalBytes,
            totalFiles: plan.totalFiles,
            version: remoteProjectVersion,
            versionId: sanitizePathSegment(remoteProjectVersion || manifestHash || "candidate"),
            raw: projectManifest
        };

        if (this._options.verifyManifest) {
            const valid = await this._options.verifyManifest(manifestInfo);
            if (!valid) {
                throw new Error(`Cocos JS hot update remote manifest rejected: ${remoteProjectVersion}`);
            }
        }

        const hasUpdate = this.hasManifestUpdate(local.version, remoteProjectVersion) || plan.totalFiles > 0;
        const snapshot: CocosJsHotUpdateCheckSnapshot = {
            backend: "js",
            local,
            manifestHash,
            packageUrl,
            plan,
            projectManifest,
            projectManifestText,
            releaseGate,
            searchPaths,
            type: COCOS_JS_HOT_UPDATE_RAW_TYPE,
            versionManifest,
            versionManifestText
        };
        return {
            forceUpdate: manifestInfo.forceUpdate ?? false,
            hasUpdate,
            localVersion: local.version || request.localVersion || "",
            manifest: manifestInfo,
            preloadAllowed: true,
            releaseGate: releaseGate ?? undefined,
            remoteVersion: remoteProjectVersion || remoteVersion,
            remoteVersionId: manifestInfo.versionId ?? null,
            supported: true,
            totalBytes: plan.totalBytes,
            totalFiles: plan.totalFiles,
            raw: snapshot
        };
    }

    async downloadUpdate(
        request: hotUpdate.HotUpdateDownloadRequest,
        reportProgress: hotUpdate.HotUpdateProgressReporter
    ): Promise<hotUpdate.HotUpdateDownloadResult> {
        return this.runDownload(request, reportProgress, false);
    }

    async resumeUpdate(
        request: hotUpdate.HotUpdateDownloadRequest,
        reportProgress: hotUpdate.HotUpdateProgressReporter
    ): Promise<hotUpdate.HotUpdateDownloadResult> {
        return this.runDownload(request, reportProgress, true);
    }

    applyVersion(version: hotUpdate.HotUpdateVersionInfo, context: hotUpdate.HotUpdateRuntimeApplyContext): void {
        const currentSearchPaths = this.sanitizeSearchPaths(this._fileUtils.getSearchPaths());
        if (context.reason === "rollback") {
            const nextSearchPaths = this.createRollbackSearchPaths(version, currentSearchPaths);
            this._fileUtils.setSearchPaths(nextSearchPaths);
            this.writeBootSearchPaths(nextSearchPaths);
            this._fileUtils.purgeCachedEntries?.();
            FLLogger.info(`[framework][cocos][hot-update][js] rollback version applied: ${version.versionId}`);
            return;
        }

        const nextSearchPaths = this.mergeSearchPaths([...version.searchPaths], currentSearchPaths);
        this._fileUtils.setSearchPaths(nextSearchPaths);
        this.writeBootSearchPaths(nextSearchPaths);
        this._fileUtils.purgeCachedEntries?.();
        FLLogger.info(`[framework][cocos][hot-update][js] version applied: ${version.versionId}`);
    }

    rollbackToEmbedded(_context: hotUpdate.HotUpdateRuntimeApplyContext): void {
        const activeSearchPathSet = new Set(
            this._versionStore.listVersionsSync()
                .flatMap((version) => version.searchPaths)
                .map((searchPath) => this.normalizeSearchPathKey(searchPath))
        );
        const nextSearchPaths = this.sanitizeSearchPaths(this._fileUtils.getSearchPaths())
            .filter((searchPath) => !activeSearchPathSet.has(this.normalizeSearchPathKey(searchPath)));
        this._fileUtils.setSearchPaths(nextSearchPaths);
        this.clearBootSearchPaths();
        this._fileUtils.purgeCachedEntries?.();
        FLLogger.info("[framework][cocos][hot-update][js] rollback to embedded search paths");
    }

    private async runDownload(
        request: hotUpdate.HotUpdateDownloadRequest,
        reportProgress: hotUpdate.HotUpdateProgressReporter,
        resumeOnly: boolean
    ): Promise<hotUpdate.HotUpdateDownloadResult> {
        const snapshot = this.requireSnapshot(request);
        const versionId = sanitizePathSegment(request.versionId || snapshot.projectManifest.version || snapshot.manifestHash || "candidate");
        const finalRoot = this._versionStore.resolveSlotRoot(versionId);
        const tempRoot = this.resolveTempSlotRoot(versionId);
        if (!resumeOnly && this._fileUtils.isDirectoryExist(tempRoot)) {
            this._fileUtils.removeDirectory(tempRoot);
        }

        this.ensureDirectory(tempRoot);
        this.writeStringFile(joinPath(tempRoot, COCOS_PROJECT_MANIFEST_FILE_NAME), snapshot.projectManifestText);
        this.writeStringFile(joinPath(tempRoot, COCOS_VERSION_MANIFEST_FILE_NAME), snapshot.versionManifestText);

        const state = resumeOnly ? this.readDownloadState(tempRoot) : null;
        const completedAssets = new Set(state?.completedAssets ?? []);
        const failedAssets = new Set<string>();
        const inFlightBytes = new Map<string, number>();
        const startedAt = this.now();
        let downloadedFiles = 0;
        let downloadedBytes = 0;
        let retryCountMax = 0;
        let currentAssetId = "";

        const emitProgress = (phase: hotUpdate.HotUpdatePhase = "download_assets"): void => {
            const transientBytes = Array.from(inFlightBytes.values()).reduce((sum, value) => sum + value, 0);
            const observedBytes = Math.min(downloadedBytes + transientBytes, snapshot.plan.totalBytes);
            const elapsedSeconds = Math.max((this.now() - startedAt) / 1000, 0.001);
            const speedBytesPerSecond = observedBytes > 0 ? observedBytes / elapsedSeconds : 0;
            const remainingBytes = Math.max(snapshot.plan.totalBytes - observedBytes, 0);
            reportProgress({
                currentAssetId,
                downloadedBytes: observedBytes,
                downloadedFiles,
                estimatedRemainingSeconds: speedBytesPerSecond > 0 && remainingBytes > 0 ? remainingBytes / speedBytesPerSecond : null,
                isResuming: resumeOnly,
                percentByBytes: normalizeProgress(observedBytes, snapshot.plan.totalBytes),
                percentByFile: normalizeProgress(downloadedFiles, snapshot.plan.totalFiles),
                phase,
                retryCount: retryCountMax,
                speedBytesPerSecond,
                totalBytes: snapshot.plan.totalBytes,
                totalFiles: snapshot.plan.totalFiles
            });
        };

        emitProgress();
        const verifiedAssets = new Set<string>();
        let dirtyCheckpointCount = 0;
        let lastCheckpointAt = this.now();
        const maybeCheckpointState = (): void => {
            dirtyCheckpointCount++;
            const currentNow = this.now();
            if (dirtyCheckpointCount >= 16 || currentNow - lastCheckpointAt >= 500) {
                this.writeDownloadState(tempRoot, versionId, snapshot, completedAssets, false);
                dirtyCheckpointCount = 0;
                lastCheckpointAt = currentNow;
            }
        };

        try {
            await this.runWithConcurrency(snapshot.plan.assets, this.resolveMaxConcurrentTask(), async (planAsset) => {
                currentAssetId = planAsset.id;
                const targetPath = joinPath(tempRoot, planAsset.relativePath);
                if (completedAssets.has(planAsset.id) && this.isFileValid(targetPath, planAsset.asset)) {
                    verifiedAssets.add(planAsset.id);
                    downloadedFiles++;
                    downloadedBytes += planAsset.size;
                    emitProgress();
                    return;
                }
                if (this.isFileValid(targetPath, planAsset.asset)) {
                    completedAssets.add(planAsset.id);
                    verifiedAssets.add(planAsset.id);
                    downloadedFiles++;
                    downloadedBytes += planAsset.size;
                    maybeCheckpointState();
                    emitProgress();
                    return;
                }

                const retryCount = await this.downloadPlanAsset(planAsset, targetPath, failedAssets, inFlightBytes, emitProgress);
                retryCountMax = Math.max(retryCountMax, retryCount);
                completedAssets.add(planAsset.id);
                verifiedAssets.add(planAsset.id);
                downloadedFiles++;
                downloadedBytes += planAsset.size;
                maybeCheckpointState();
                emitProgress();
            });
        } catch (error) {
            if (dirtyCheckpointCount > 0) {
                this.writeDownloadState(tempRoot, versionId, snapshot, completedAssets, false);
                dirtyCheckpointCount = 0;
            }
            throw error;
        }

        if (failedAssets.size > 0) {
            if (dirtyCheckpointCount > 0) {
                this.writeDownloadState(tempRoot, versionId, snapshot, completedAssets, false);
                dirtyCheckpointCount = 0;
            }
            emitProgress("retry_failed_assets");
            throw new Error(`Cocos JS hot update download failed assets: ${Array.from(failedAssets).join(", ")}`);
        }

        for (const planAsset of snapshot.plan.assets) {
            if (verifiedAssets.has(planAsset.id)) {
                continue;
            }
            const targetPath = joinPath(tempRoot, planAsset.relativePath);
            if (!this.isFileValid(targetPath, planAsset.asset)) {
                throw new Error(`Cocos JS hot update asset verification failed after download: ${planAsset.id}`);
            }
        }

        this.writeDownloadState(tempRoot, versionId, snapshot, completedAssets, true);
        this.commitTempSlot(tempRoot, finalRoot);
        const searchPaths = this.resolveSearchPaths(snapshot.projectManifest, finalRoot);
        const manifestInfo: CocosHotUpdateManifestInfo = {
            channel: this._options.channel,
            engineVersion: this._options.engineVersion,
            manifestHash: snapshot.manifestHash,
            nativeVersion: this._options.nativeVersion,
            preloadAllowed: true,
            rollbackAllowed: true,
            searchPaths,
            totalBytes: snapshot.plan.totalBytes,
            totalFiles: snapshot.plan.totalFiles,
            version: snapshot.projectManifest.version ?? request.checkResult?.remoteVersion ?? versionId,
            versionId,
            raw: snapshot.projectManifest
        };
        emitProgress("verify");
        return {
            downloadedBytes: snapshot.plan.totalBytes,
            downloadedFiles: snapshot.plan.totalFiles,
            failedAssets: [],
            manifest: manifestInfo,
            manifestHash: snapshot.manifestHash,
            raw: {
                ...snapshot,
                retryCountMax
            },
            resumed: resumeOnly,
            searchPaths,
            totalBytes: snapshot.plan.totalBytes,
            totalFiles: snapshot.plan.totalFiles,
            version: manifestInfo.version,
            versionId
        };
    }

    private async downloadPlanAsset(
        planAsset: CocosJsHotUpdatePlanAsset,
        targetPath: string,
        failedAssets: Set<string>,
        inFlightBytes: Map<string, number>,
        emitProgress: () => void
    ): Promise<number> {
        const maxAttempts = this._options.retryFailedAssets === false ? 1 : 2;
        let lastError: unknown = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const response = await this._downloader.download({
                    onProgress: (progress) => {
                        inFlightBytes.set(planAsset.id, progress.downloadedBytes);
                        emitProgress();
                    },
                    responseType: "arraybuffer",
                    storagePath: targetPath,
                    timeoutMs: this.resolveTimeoutMs(),
                    url: attempt > 1 ? this.withCacheBuster(planAsset.url) : planAsset.url
                });
                inFlightBytes.delete(planAsset.id);
                if (!response.writtenToFile) {
                    const memoryBytes = toBytes(response.data);
                    if (!this.isBytesValid(memoryBytes, planAsset.asset)) {
                        throw new Error(`Asset md5/size mismatch: ${planAsset.id}`);
                    }
                    this.writeFileData(targetPath, memoryBytes);
                } else if (!this.isFileValid(targetPath, planAsset.asset)) {
                    this._fileUtils.removeFile(targetPath);
                    throw new Error(`Asset md5/size mismatch: ${planAsset.id}`);
                }
                if (this._options.verifyAsset && !this._options.verifyAsset(targetPath, planAsset.asset)) {
                    this._fileUtils.removeFile(targetPath);
                    throw new Error(`Asset rejected by verifyAsset: ${planAsset.id}`);
                }

                return attempt - 1;
            } catch (error) {
                inFlightBytes.delete(planAsset.id);
                lastError = error;
                if (attempt < maxAttempts) {
                    continue;
                }
            }
        }

        failedAssets.add(planAsset.id);
        throw lastError instanceof Error ? lastError : new Error(String(lastError));
    }

    private async readLocalManifestSnapshot(request: hotUpdate.HotUpdateCheckRequest): Promise<CocosLocalManifestSnapshot> {
        const activeState = await this._versionStore.getActiveState();
        const activeVersion = activeState?.activeVersionId
            ? await this._versionStore.getVersion(activeState.activeVersionId)
            : null;
        const activeManifest = this.readActiveProjectManifest(activeVersion);
        const embeddedManifest = this.readProjectManifestFromPath(this.resolveLocalManifestPath());
        const manifest = activeManifest.manifest ?? embeddedManifest.manifest;
        const version = activeVersion?.version
            ?? (typeof manifest?.version === "string" ? manifest.version : "")
            ?? request.localVersion
            ?? "";
        return {
            activeVersion,
            assets: this.createAssetMap(manifest),
            manifest,
            manifestPath: activeManifest.manifestPath ?? embeddedManifest.manifestPath,
            version,
            versionId: activeVersion?.versionId ?? activeState?.activeVersionId ?? null
        };
    }

    private readActiveProjectManifest(version: hotUpdate.HotUpdateVersionInfo | null): { manifest: CocosProjectManifestRaw | null; manifestPath: string | null } {
        if (!version) {
            return { manifest: null, manifestPath: null };
        }

        for (const searchPath of version.searchPaths) {
            const manifestPath = joinPath(searchPath, COCOS_PROJECT_MANIFEST_FILE_NAME);
            const manifest = this.readProjectManifestFromPath(manifestPath);
            if (manifest.manifest) {
                return manifest;
            }
        }

        return { manifest: null, manifestPath: null };
    }

    private readProjectManifestFromPath(filePath: string): { manifest: CocosProjectManifestRaw | null; manifestPath: string | null } {
        const resolvedPath = this.resolveFilePath(filePath);
        if (!this._fileUtils.isFileExist(resolvedPath)) {
            return { manifest: null, manifestPath: null };
        }

        try {
            return {
                manifest: parseJsonObject<CocosProjectManifestRaw>(
                    this._fileUtils.getStringFromFile(resolvedPath),
                    resolvedPath
                ),
                manifestPath: resolvedPath
            };
        } catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update][js] read project manifest failed: ${resolvedPath}`, error);
            return { manifest: null, manifestPath: resolvedPath };
        }
    }

    private createDownloadPlan(
        local: CocosLocalManifestSnapshot,
        remoteManifest: CocosProjectManifestRaw,
        packageUrl: string
    ): CocosJsHotUpdateDownloadPlan {
        const remoteAssets = this.createAssetMap(remoteManifest);
        const assets: CocosJsHotUpdatePlanAsset[] = [];
        for (const [assetId, remoteAsset] of remoteAssets) {
            const localAsset = local.assets.get(assetId);
            if (localAsset && localAsset.md5 === remoteAsset.md5 && localAsset.size === remoteAsset.size) {
                continue;
            }

            const relativePath = normalizeManifestAssetPath(remoteAsset.path || assetId);
            const size = typeof remoteAsset.size === "number" && Number.isFinite(remoteAsset.size)
                ? remoteAsset.size
                : 0;
            assets.push({
                asset: {
                    ...remoteAsset,
                    path: relativePath
                },
                id: assetId,
                relativePath,
                size,
                url: joinUrl(packageUrl, assetId)
            });
        }

        return {
            assets,
            totalBytes: assets.reduce((sum, asset) => sum + asset.size, 0),
            totalFiles: assets.length
        };
    }

    private createAssetMap(manifest: CocosProjectManifestRaw | null): Map<string, CocosHotUpdateManifestAsset> {
        const result = new Map<string, CocosHotUpdateManifestAsset>();
        if (!manifest?.assets) {
            return result;
        }

        for (const [assetId, rawAsset] of Object.entries(manifest.assets)) {
            const relativePath = normalizeManifestAssetPath(rawAsset.path || assetId);
            if (rawAsset.compressed) {
                throw new Error(`Cocos JS hot update does not support compressed asset yet: ${assetId}`);
            }

            result.set(assetId, {
                compressed: rawAsset.compressed,
                md5: typeof rawAsset.md5 === "string" ? rawAsset.md5 : undefined,
                path: relativePath,
                size: typeof rawAsset.size === "number" && Number.isFinite(rawAsset.size)
                    ? rawAsset.size
                    : undefined
            });
        }

        return result;
    }

    private createVersionOnlyCheckResult(
        request: hotUpdate.HotUpdateCheckRequest,
        local: CocosLocalManifestSnapshot,
        versionManifest: CocosVersionManifestRaw,
        versionManifestText: string,
        releaseGate: hotUpdate.HotUpdateReleaseGate | null
    ): hotUpdate.HotUpdateCheckResult {
        const remoteVersion = typeof versionManifest.version === "string" ? versionManifest.version : null;
        return {
            forceUpdate: false,
            hasUpdate: false,
            localVersion: local.version || request.localVersion || "",
            manifest: remoteVersion
                ? {
                    channel: this._options.channel,
                    engineVersion: this._options.engineVersion,
                    manifestHash: md5(versionManifestText),
                    nativeVersion: this._options.nativeVersion,
                    preloadAllowed: false,
                    rollbackAllowed: true,
                    totalBytes: 0,
                    totalFiles: 0,
                    version: remoteVersion,
                    versionId: null,
                    raw: versionManifest
                }
                : undefined,
            preloadAllowed: false,
            releaseGate: releaseGate ?? undefined,
            remoteVersion,
            remoteVersionId: null,
            supported: true,
            totalBytes: 0,
            totalFiles: 0,
            raw: {
                backend: "js",
                releaseGate,
                type: COCOS_JS_HOT_UPDATE_RAW_TYPE,
                versionManifest,
                versionManifestText
            }
        };
    }

    private readProvidedVersionManifestSnapshot(expectedUrl: string): CocosProvidedVersionManifestSnapshot | null {
        const source = this._options.versionManifestSnapshot;
        const snapshot = typeof source === "function" ? source() : source;
        if (!snapshot || typeof snapshot !== "object") {
            return null;
        }
        if (typeof snapshot.url === "string" && !manifestUrlsEqual(snapshot.url, expectedUrl)) {
            return null;
        }

        const raw = this.resolveSnapshotRaw(snapshot);
        if (!isRecord(raw)) {
            return null;
        }

        const versionManifest = raw as CocosVersionManifestRaw;
        const versionManifestText = typeof snapshot.text === "string" && snapshot.text.length > 0
            ? snapshot.text
            : JSON.stringify(versionManifest);
        const remoteVersion = typeof snapshot.version === "string"
            ? snapshot.version
            : typeof versionManifest.version === "string"
                ? versionManifest.version
                : null;
        FLLogger.info(`[framework][cocos][hot-update][js] reuse boot version.manifest snapshot: ${remoteVersion ?? "-"}`);
        return {
            releaseGate: this.normalizeReleaseGate(snapshot.releaseGate ?? versionManifest[FL_RELEASE_GATE_FIELD]),
            remoteVersion,
            versionManifest,
            versionManifestText
        };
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

    private createNoUpdateCheckResult(
        request: hotUpdate.HotUpdateCheckRequest,
        local: CocosLocalManifestSnapshot,
        versionManifest: CocosVersionManifestRaw,
        versionManifestText: string,
        releaseGate: hotUpdate.HotUpdateReleaseGate | null
    ): hotUpdate.HotUpdateCheckResult {
        const remoteVersion = typeof versionManifest.version === "string" ? versionManifest.version : local.version || null;
        return {
            forceUpdate: false,
            hasUpdate: false,
            localVersion: local.version || request.localVersion || "",
            manifest: remoteVersion
                ? {
                    channel: this._options.channel,
                    engineVersion: this._options.engineVersion,
                    manifestHash: md5(versionManifestText),
                    nativeVersion: this._options.nativeVersion,
                    preloadAllowed: false,
                    rollbackAllowed: true,
                    totalBytes: 0,
                    totalFiles: 0,
                    version: remoteVersion,
                    versionId: local.versionId,
                    raw: versionManifest
                }
                : undefined,
            preloadAllowed: false,
            releaseGate: releaseGate ?? undefined,
            remoteVersion,
            remoteVersionId: local.versionId,
            supported: true,
            totalBytes: 0,
            totalFiles: 0,
            raw: {
                backend: "js",
                releaseGate,
                type: COCOS_JS_HOT_UPDATE_RAW_TYPE,
                versionManifest,
                versionManifestText
            }
        };
    }

    private shouldReadProjectManifest(
        local: CocosLocalManifestSnapshot,
        remoteVersion: string | null,
        gate: hotUpdate.HotUpdateReleaseGate | null
    ): boolean {
        if ((gate?.phase === "preload" || gate?.phase === "activate")
            && this.isReleaseGateTargetKnownUsable(gate, ["ready", "candidate", "active"])) {
            return false;
        }
        if (gate?.phase === "force_activate") {
            return this.shouldForceActivateReadProjectManifest(local, gate);
        }
        if (!remoteVersion) {
            return false;
        }

        return this.hasManifestUpdate(local.version, remoteVersion);
    }

    private shouldForceActivateReadProjectManifest(
        local: CocosLocalManifestSnapshot,
        gate: hotUpdate.HotUpdateReleaseGate
    ): boolean {
        if (!this.releaseGateAppliesToLocalVersion(local, gate)) {
            return false;
        }
        if (this.isReleaseGateTargetAlreadyActive(local, gate)) {
            return false;
        }
        if (this.isReleaseGateTargetKnownActive(gate)) {
            return false;
        }

        return true;
    }

    private releaseGateAppliesToLocalVersion(
        local: CocosLocalManifestSnapshot,
        gate: hotUpdate.HotUpdateReleaseGate
    ): boolean {
        if (gate.appliesToVersions?.length && !gate.appliesToVersions.includes(local.version)) {
            return false;
        }
        if (gate.appliesToVersionIds?.length && (!local.versionId || !gate.appliesToVersionIds.includes(local.versionId))) {
            return false;
        }

        return true;
    }

    private isReleaseGateTargetAlreadyActive(
        local: CocosLocalManifestSnapshot,
        gate: hotUpdate.HotUpdateReleaseGate
    ): boolean {
        if (gate.targetVersionId && local.versionId === gate.targetVersionId) {
            return true;
        }
        if (gate.targetVersion && (local.version === gate.targetVersion || local.versionId === gate.targetVersion)) {
            return true;
        }

        return false;
    }

    private isReleaseGateTargetKnownActive(gate: hotUpdate.HotUpdateReleaseGate): boolean {
        const activeState = this._versionStore.readActiveStateSync();
        if (this.releaseGateTargetMatches(null, activeState?.activeVersionId, gate)) {
            return true;
        }
        if (activeState?.activeVersionId) {
            const activeVersion = this._versionStore.readVersionSync(activeState.activeVersionId);
            if (activeVersion
                && activeVersion.status === "active"
                && activeVersion.health !== "broken"
                && this.releaseGateTargetMatches(activeVersion.version, activeVersion.versionId, gate)) {
                return true;
            }
        }

        return this._versionStore.listVersionsSync().some((version) => {
            if (version.status !== "active" || version.health === "broken") {
                return false;
            }
            return this.releaseGateTargetMatches(version.version, version.versionId, gate);
        });
    }

    private isReleaseGateTargetKnownUsable(
        gate: hotUpdate.HotUpdateReleaseGate,
        statuses: readonly hotUpdate.HotUpdateVersionInfo["status"][]
    ): boolean {
        if (!gate.targetVersion && !gate.targetVersionId) {
            return false;
        }

        return this._versionStore.listVersionsSync().some((version) => {
            if (!statuses.includes(version.status) || version.health === "broken") {
                return false;
            }

            return this.releaseGateTargetMatches(version.version, version.versionId, gate);
        });
    }

    private releaseGateTargetMatches(
        version: string | null | undefined,
        versionId: string | null | undefined,
        gate: hotUpdate.HotUpdateReleaseGate
    ): boolean {
        if (gate.targetVersionId && versionId === gate.targetVersionId) {
            return true;
        }
        if (gate.targetVersion && (version === gate.targetVersion || versionId === gate.targetVersion)) {
            return true;
        }

        return false;
    }

    private hasManifestUpdate(localVersion: string, remoteVersion: string): boolean {
        if (!remoteVersion) {
            return false;
        }

        return (this._options.versionCompare ?? defaultVersionCompare)(localVersion || "", remoteVersion) < 0;
    }

    private shouldUseVersionManifestOnlyCheck(gate: hotUpdate.HotUpdateReleaseGate | null): boolean {
        return gate?.phase === "disabled"
            || gate?.phase === "rollback"
            || gate?.phase === "rollback_to_embedded";
    }

    private resolveRemoteProjectManifestUrl(
        localManifest: CocosProjectManifestRaw | null,
        versionManifest: CocosVersionManifestRaw
    ): string {
        const url = versionManifest.remoteManifestUrl || localManifest?.remoteManifestUrl;
        if (!url) {
            throw new Error("Cocos JS hot update manifest does not contain remoteManifestUrl.");
        }

        return url;
    }

    private resolvePackageUrl(
        projectManifest: CocosProjectManifestRaw,
        versionManifest: CocosVersionManifestRaw
    ): string {
        const packageUrl = projectManifest.packageUrl || versionManifest.packageUrl;
        if (!packageUrl) {
            throw new Error("Cocos JS hot update manifest does not contain packageUrl.");
        }

        return normalizeUrl(packageUrl);
    }

    private resolveSearchPaths(manifest: CocosProjectManifestRaw, slotRoot: string): string[] {
        const manifestSearchPaths = Array.isArray(manifest.searchPaths) ? manifest.searchPaths : [];
        const basePaths = manifestSearchPaths.length > 0 ? manifestSearchPaths : [""];
        return this.mergeSearchPaths(basePaths.map((searchPath) => {
            const normalized = normalizePath(searchPath);
            if (isAbsoluteSearchPath(normalized)) {
                return ensureTrailingSlash(normalized);
            }

            return ensureTrailingSlash(joinPath(slotRoot, normalized));
        }), []);
    }

    private requireSnapshot(request: hotUpdate.HotUpdateDownloadRequest): CocosJsHotUpdateCheckSnapshot {
        const raw = request.checkResult?.raw;
        if (isRecord(raw)
            && raw.type === COCOS_JS_HOT_UPDATE_RAW_TYPE
            && raw.backend === "js"
            && isRecord(raw.projectManifest)
            && typeof raw.projectManifestText === "string"
            && isRecord(raw.versionManifest)
            && typeof raw.versionManifestText === "string"
            && isRecord(raw.plan)) {
            return raw as unknown as CocosJsHotUpdateCheckSnapshot;
        }

        throw new Error("Cocos JS hot update download requires a JS backend check snapshot.");
    }

    private readDownloadState(tempRoot: string): CocosJsHotUpdateDownloadState | null {
        const statePath = joinPath(tempRoot, COCOS_DOWNLOAD_STATE_FILE_NAME);
        if (!this._fileUtils.isFileExist(statePath)) {
            return null;
        }

        try {
            return parseJsonObject<CocosJsHotUpdateDownloadState>(
                this._fileUtils.getStringFromFile(statePath),
                statePath
            );
        } catch {
            return null;
        }
    }

    private writeDownloadState(
        tempRoot: string,
        versionId: string,
        snapshot: CocosJsHotUpdateCheckSnapshot,
        completedAssets: ReadonlySet<string>,
        complete: boolean
    ): void {
        this.writeStringFile(joinPath(tempRoot, COCOS_DOWNLOAD_STATE_FILE_NAME), JSON.stringify({
            completedAssets: Array.from(completedAssets),
            complete,
            manifestHash: snapshot.manifestHash,
            plan: snapshot.plan.assets,
            updatedAt: this.now(),
            version: snapshot.projectManifest.version ?? versionId,
            versionId
        } satisfies CocosJsHotUpdateDownloadState));
    }

    private async repairInterruptedSlots(): Promise<void> {
        if (!this._fileUtils.listFiles || !this._fileUtils.isDirectoryExist(this._versionStore.slotsRootPath)) {
            return;
        }

        for (const entry of this._fileUtils.listFiles(this._versionStore.slotsRootPath)) {
            const normalized = normalizePath(entry).replace(/\/+$/, "");
            if (!this._fileUtils.isDirectoryExist(normalized)) {
                continue;
            }
            if (!normalized.endsWith(COCOS_TEMP_PACKAGE_SUFFIX)) {
                this.repairCommittedSlotState(normalized);
                continue;
            }

            const state = this.readDownloadState(normalized);
            if (!state?.complete) {
                continue;
            }

            const versionId = normalized.slice(0, -COCOS_TEMP_PACKAGE_SUFFIX.length).split("/").pop();
            if (!versionId) {
                continue;
            }

            try {
                const finalRoot = this._versionStore.resolveSlotRoot(versionId);
                this.commitTempSlot(normalized, finalRoot);
                this.writeRepairedVersionStateFromSlot(finalRoot, versionId, state);
            } catch (error) {
                FLLogger.warn(`[framework][cocos][hot-update][js] repair temp slot failed: ${normalized}`, error);
            }
        }
    }

    private repairCommittedSlotState(slotRoot: string): void {
        const versionId = getPathBasename(slotRoot);
        if (!versionId || versionId.endsWith(COCOS_TEMP_PACKAGE_SUFFIX) || this._versionStore.readVersionSync(versionId)) {
            return;
        }

        try {
            this.writeRepairedVersionStateFromSlot(slotRoot, versionId, null);
        } catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update][js] repair committed slot state failed: ${slotRoot}`, error);
        }
    }

    private writeRepairedVersionStateFromSlot(
        slotRoot: string,
        versionId: string,
        state: CocosJsHotUpdateDownloadState | null
    ): void {
        if (this._versionStore.readVersionSync(versionId)) {
            return;
        }

        const projectManifestPath = joinPath(slotRoot, COCOS_PROJECT_MANIFEST_FILE_NAME);
        if (!this._fileUtils.isFileExist(projectManifestPath)) {
            return;
        }

        const projectManifestText = this._fileUtils.getStringFromFile(projectManifestPath);
        const projectManifest = parseJsonObject<CocosProjectManifestRaw>(projectManifestText, projectManifestPath);
        const assets = Array.from(this.createAssetMap(projectManifest).values());
        const planBytes = state?.plan.reduce((sum, asset) => sum + asset.size, 0);
        const assetBytes = assets.reduce((sum, asset) => sum + (asset.size ?? 0), 0);
        const activeState = this._versionStore.readActiveStateSync();
        const isActive = activeState?.activeVersionId === versionId;
        const now = this.now();
        const createdAt = state?.updatedAt ?? now;
        this._versionStore.writeVersionSync({
            activatedAt: isActive ? activeState?.activatedAt ?? now : null,
            channel: this._options.channel,
            createdAt,
            downloadedBytes: planBytes ?? assetBytes,
            downloadedFiles: state?.plan.length ?? assets.length,
            engineVersion: this._options.engineVersion ?? null,
            health: isActive ? "pending" : "unknown",
            lastUsedAt: isActive ? activeState?.activatedAt ?? now : null,
            manifestHash: state?.manifestHash ?? md5(projectManifestText),
            nativeVersion: this._options.nativeVersion ?? null,
            searchPaths: this.resolveSearchPaths(projectManifest, slotRoot),
            status: isActive ? "active" : "ready",
            totalBytes: planBytes ?? assetBytes,
            totalFiles: state?.plan.length ?? assets.length,
            version: projectManifest.version ?? state?.version ?? versionId,
            versionId
        });
    }

    private commitTempSlot(tempRoot: string, finalRoot: string): void {
        const normalizedTemp = normalizePath(tempRoot).replace(/\/+$/, "");
        const normalizedFinal = normalizePath(finalRoot).replace(/\/+$/, "");
        if (!normalizedTemp.endsWith(COCOS_TEMP_PACKAGE_SUFFIX)) {
            throw new Error(`Refuse to commit non-temp hot update slot: ${tempRoot}`);
        }
        if (!normalizedTemp.startsWith(`${normalizePath(this._versionStore.slotsRootPath).replace(/\/+$/, "")}/`)) {
            throw new Error(`Refuse to commit temp slot outside hot update root: ${tempRoot}`);
        }
        if (this._fileUtils.isDirectoryExist(normalizedFinal)) {
            this._fileUtils.removeDirectory(normalizedFinal);
        } else if (this._fileUtils.isFileExist(normalizedFinal)) {
            this._fileUtils.removeFile(normalizedFinal);
        }

        if (this._fileUtils.renameFile?.(normalizedTemp, normalizedFinal)) {
            return;
        }

        this.ensureDirectory(normalizedFinal);
        this.copyDirectory(normalizedTemp, normalizedFinal);
        this._fileUtils.removeDirectory(normalizedTemp);
    }

    private copyDirectory(sourceRoot: string, destRoot: string): void {
        for (const sourcePath of this.listFilesRecursively(sourceRoot)) {
            const normalizedSource = normalizePath(sourcePath).replace(/\/+$/, "");
            const relativePath = normalizedSource.slice(normalizePath(sourceRoot).replace(/\/+$/, "").length + 1);
            if (!relativePath) {
                continue;
            }

            const destPath = joinPath(destRoot, relativePath);
            if (this._fileUtils.isDirectoryExist(normalizedSource)) {
                this.ensureDirectory(destPath);
                continue;
            }
            if (this._fileUtils.isFileExist(normalizedSource)) {
                this.writeFileData(destPath, this.readFileData(normalizedSource));
            }
        }
    }

    private listFilesRecursively(dirPath: string): string[] {
        const result: string[] = [];
        if (this._fileUtils.listFilesRecursively) {
            this._fileUtils.listFilesRecursively(dirPath, result);
            return result;
        }

        const visit = (current: string): void => {
            const entries = this._fileUtils.listFiles?.(current) ?? [];
            for (const entry of entries) {
                result.push(entry);
                if (this._fileUtils.isDirectoryExist(entry)) {
                    visit(entry);
                }
            }
        };
        visit(dirPath);
        return result;
    }

    private isFileValid(filePath: string, asset: CocosHotUpdateManifestAsset): boolean {
        if (!this._fileUtils.isFileExist(filePath)) {
            return false;
        }

        const bytes = toBytes(this.readFileData(filePath));
        return this.isBytesValid(bytes, asset);
    }

    private isBytesValid(bytes: Uint8Array, asset: CocosHotUpdateManifestAsset): boolean {
        if (typeof asset.size === "number" && bytes.length !== asset.size) {
            return false;
        }
        if (asset.md5 && md5(bytes) !== asset.md5) {
            return false;
        }

        return true;
    }

    private readFileData(filePath: string): string | ArrayBuffer | Uint8Array {
        if (this._fileUtils.getDataFromFile) {
            return this._fileUtils.getDataFromFile(filePath);
        }

        return this._fileUtils.getStringFromFile(filePath);
    }

    private writeFileData(filePath: string, data: string | ArrayBuffer | Uint8Array): void {
        this.ensureDirectory(getPathDir(filePath));
        let ok = false;
        if (typeof data === "string") {
            ok = this._fileUtils.writeStringToFile(data, filePath);
        } else if (this._fileUtils.writeDataToFile) {
            ok = this._fileUtils.writeDataToFile(toBytes(data), filePath);
        } else {
            throw new Error("Cocos JS hot update binary file write is unsupported in current runtime.");
        }
        if (!ok) {
            throw new Error(`Write Cocos JS hot update file failed: ${filePath}`);
        }
    }

    private writeStringFile(filePath: string, content: string): void {
        this.ensureDirectory(getPathDir(filePath));
        if (!this._fileUtils.writeStringToFile(content, filePath)) {
            throw new Error(`Write Cocos JS hot update file failed: ${filePath}`);
        }
    }

    private ensureDirectory(dirPath: string): void {
        const normalized = normalizePath(dirPath);
        if (!normalized || this._fileUtils.isDirectoryExist(normalized)) {
            return;
        }

        const parts = normalized.split("/").filter((part) => part.length > 0);
        let current = normalized.startsWith("/") ? "/" : "";
        for (const part of parts) {
            current = current === "/" || current.length === 0 ? `${current}${part}` : `${current}/${part}`;
            if (current.endsWith(":")) {
                continue;
            }
            if (!this._fileUtils.isDirectoryExist(current)) {
                this._fileUtils.createDirectory(current);
            }
        }
    }

    private async runWithConcurrency<T>(
        items: readonly T[],
        concurrency: number,
        worker: (item: T) => Promise<void>
    ): Promise<void> {
        let nextIndex = 0;
        const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
            for (;;) {
                const index = nextIndex++;
                if (index >= items.length) {
                    return;
                }

                await worker(items[index]);
            }
        });
        await Promise.all(workers);
    }

    private resolveLocalManifestPath(): string {
        return this.resolveFilePath(this._options.localManifestUrl);
    }

    private writeDebugTrace(eventName: string, details: unknown): void {
        const rootPath = this._versionStore.rootPath;
        const enabled = this._fileUtils.isFileExist(joinPath(rootPath, "hot-update-trace.enabled"))
            || this._fileUtils.isFileExist(joinPath(rootPath, "boot-trace.enabled"));
        if (!enabled) {
            return;
        }

        try {
            const tracePath = joinPath(rootPath, "hot-update-trace.jsonl");
            const previous = this._fileUtils.isFileExist(tracePath)
                ? this._fileUtils.getStringFromFile(tracePath)
                : "";
            const lines = previous
                .split("\n")
                .filter((line) => line.length > 0)
                .slice(-120);
            lines.push(JSON.stringify({
                at: this.now(),
                details,
                event: eventName
            }));
            this._fileUtils.writeStringToFile(`${lines.join("\n")}\n`, tracePath);
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] write debug trace failed", error);
        }
    }

    private resolveFilePath(filePath: string): string {
        try {
            return this._fileUtils.fullPathForFilename?.(filePath) || filePath;
        } catch {
            return filePath;
        }
    }

    private resolveTempSlotRoot(versionId: string): string {
        return `${this._versionStore.resolveSlotRoot(versionId).replace(/\/+$/, "")}${COCOS_TEMP_PACKAGE_SUFFIX}`;
    }

    private async downloadText(url: string): Promise<string> {
        const response = await this._downloader.download({
            responseType: "text",
            timeoutMs: this.resolveTimeoutMs(),
            url
        });
        if (typeof response.data === "string") {
            return response.data;
        }

        return bytesToUtf8String(toBytes(response.data));
    }

    private withCacheBuster(url: string): string {
        if (this._options.requestCacheBust === false) {
            return url;
        }

        const separator = url.includes("?") ? "&" : "?";
        return `${url}${separator}_t=${this.now()}`;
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

    private mergeSearchPaths(updateSearchPaths: string[], currentSearchPaths: string[]): string[] {
        const merged: string[] = [];
        for (const searchPath of [...updateSearchPaths, ...currentSearchPaths]) {
            if (searchPath && !merged.includes(searchPath)) {
                merged.push(searchPath);
            }
        }

        return merged;
    }

    private writeBootSearchPaths(searchPaths: readonly string[]): void {
        try {
            sys.localStorage?.setItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY, JSON.stringify(this.sanitizeSearchPaths(searchPaths)));
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] write boot search paths failed", error);
        }
    }

    private clearBootSearchPaths(): void {
        try {
            sys.localStorage?.removeItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY);
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] clear boot search paths failed", error);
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

    private isSupported(): boolean {
        return !!this._fileUtils && !!this._downloader && this.hasReliableBinaryFileIo();
    }

    private hasReliableBinaryFileIo(): boolean {
        if (this._binaryFileIoSupported != null) {
            return this._binaryFileIoSupported;
        }
        if (!this._fileUtils.writeDataToFile || !this._fileUtils.getDataFromFile) {
            this._binaryFileIoSupported = false;
            return false;
        }

        const probePath = joinPath(this._versionStore.rootPath, ".fl-hot-update-binary-probe");
        const probeBytes = new Uint8Array([0, 255, 65, 10]);
        try {
            const ok = this._fileUtils.writeDataToFile(probeBytes, probePath);
            if (!ok || !this._fileUtils.isFileExist(probePath)) {
                this._binaryFileIoSupported = false;
                return false;
            }
            const restored = toBytes(this._fileUtils.getDataFromFile(probePath));
            this._binaryFileIoSupported = restored.length === probeBytes.length
                && probeBytes.every((byte, index) => restored[index] === byte);
            return this._binaryFileIoSupported;
        } catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] binary file IO probe failed", error);
            this._binaryFileIoSupported = false;
            return false;
        } finally {
            try {
                if (this._fileUtils.isFileExist(probePath)) {
                    this._fileUtils.removeFile(probePath);
                }
            } catch {
                // 探测文件清理失败不影响本次能力判定。
            }
        }
    }

    private resolveMaxConcurrentTask(): number {
        const value = this._options.maxConcurrentTask ?? 4;
        return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
    }

    private resolveTimeoutMs(): number {
        const value = this._options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        return Number.isFinite(value) && value > 0 ? value : DEFAULT_TIMEOUT_MS;
    }

    private now(): number {
        return this._options.now?.() ?? Date.now();
    }
}

class DefaultCocosJsHotUpdateDownloader implements CocosJsHotUpdateDownloader {
    private readonly _xhrDownloader = new XhrCocosJsHotUpdateDownloader();

    download(request: Parameters<CocosJsHotUpdateDownloader["download"]>[0]): Promise<CocosJsHotUpdateDownloadResponse> {
        if (request.responseType === "arraybuffer"
            && request.storagePath
            && this.canUseNativeDownloader()) {
            return this.downloadFileWithNativeDownloader(request);
        }

        return this._xhrDownloader.download(request);
    }

    private canUseNativeDownloader(): boolean {
        const downloaderCtor = (native as unknown as { Downloader?: unknown } | undefined)?.Downloader;
        return !!sys.isNative && typeof downloaderCtor === "function";
    }

    private downloadFileWithNativeDownloader(
        request: Parameters<CocosJsHotUpdateDownloader["download"]>[0]
    ): Promise<CocosJsHotUpdateDownloadResponse> {
        const downloaderCtor = (native as unknown as { Downloader?: new (hints?: unknown) => CocosNativeDownloader } | undefined)?.Downloader;
        const storagePath = request.storagePath;
        if (!downloaderCtor || !storagePath) {
            return this._xhrDownloader.download(request);
        }

        return new Promise((resolve, reject) => {
            let settled = false;
            const settle = (handler: () => void): void => {
                if (settled) {
                    return;
                }
                settled = true;
                handler();
            };

            try {
                const downloader = new downloaderCtor({
                    tempFileNameSuffix: COCOS_NATIVE_DOWNLOAD_TEMP_SUFFIX,
                    timeoutInSeconds: Math.max(1, Math.ceil(request.timeoutMs / 1000))
                });
                downloader.onProgress = (_task, _bytesReceived, totalBytesReceived, totalBytesExpected) => {
                    request.onProgress?.({
                        downloadedBytes: totalBytesReceived,
                        totalBytes: totalBytesExpected
                    });
                };
                downloader.onSuccess = (task) => {
                    settle(() => resolve({
                        data: new Uint8Array(0),
                        status: 200,
                        statusText: "OK",
                        storagePath: task.storagePath || storagePath,
                        url: task.requestURL || request.url,
                        writtenToFile: true
                    }));
                };
                downloader.onError = (task, errorCode, errorCodeInternal, errorStr) => {
                    settle(() => reject(new Error(
                        `Native download failed: ${errorCode}/${errorCodeInternal} ${errorStr || ""} ${task.requestURL || request.url}`
                    )));
                };
                downloader.createDownloadTask(request.url, storagePath, request.url);
            } catch (error) {
                settle(() => reject(error));
            }
        });
    }
}

type CocosNativeDownloadTask = {
    readonly identifier?: string;
    readonly requestURL?: string;
    readonly storagePath?: string;
};

type CocosNativeDownloader = {
    createDownloadTask(requestURL: string, storagePath: string, identifier?: string): CocosNativeDownloadTask;
    onError?: (
        task: CocosNativeDownloadTask,
        errorCode: number,
        errorCodeInternal: number,
        errorStr: string
    ) => void;
    onProgress?: (
        task: CocosNativeDownloadTask,
        bytesReceived: number,
        totalBytesReceived: number,
        totalBytesExpected: number
    ) => void;
    onSuccess?: (task: CocosNativeDownloadTask) => void;
};

class XhrCocosJsHotUpdateDownloader implements CocosJsHotUpdateDownloader {
    download(request: Parameters<CocosJsHotUpdateDownloader["download"]>[0]): Promise<CocosJsHotUpdateDownloadResponse> {
        const XhrCtor = globalThis.XMLHttpRequest;
        if (typeof XhrCtor !== "function") {
            return Promise.reject(new Error("XMLHttpRequest is unavailable for Cocos JS hot update."));
        }

        return new Promise((resolve, reject) => {
            let xhr: XMLHttpRequest;
            try {
                xhr = new XhrCtor();
                xhr.open("GET", request.url, true);
                xhr.timeout = request.timeoutMs;
                xhr.responseType = request.responseType === "arraybuffer" ? "arraybuffer" : "text";
                xhr.onprogress = (event) => {
                    request.onProgress?.({
                        downloadedBytes: event.loaded,
                        totalBytes: event.lengthComputable ? event.total : 0
                    });
                };
                xhr.onload = () => {
                    if (xhr.status !== 0 && (xhr.status < 200 || xhr.status >= 300)) {
                        reject(new Error(`Download failed: ${xhr.status} ${xhr.statusText} ${request.url}`));
                        return;
                    }

                    resolve({
                        data: request.responseType === "text"
                            ? xhr.responseText
                            : xhr.response ?? xhr.responseText,
                        headers: safeGetAllResponseHeaders(xhr),
                        status: xhr.status,
                        statusText: xhr.statusText,
                        url: request.url
                    });
                };
                xhr.onerror = () => reject(new Error(`Download network error: ${request.url}`));
                xhr.ontimeout = () => reject(new Error(`Download timeout: ${request.url}`));
                xhr.onabort = () => reject(new Error(`Download aborted: ${request.url}`));
                xhr.send();
            } catch (error) {
                reject(error);
            }
        });
    }
}

function parseJsonObject<T extends object>(text: string, label: string): T {
    let value: unknown;
    try {
        value = JSON.parse(text || "null");
    } catch (error) {
        throw new Error(`Parse ${label} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!isRecord(value)) {
        throw new Error(`${label} must be a JSON object.`);
    }

    return value as T;
}

function normalizeManifestAssetPath(value: string): string {
    const normalized = normalizePath(value).replace(/^\/+/, "");
    if (!normalized || isAbsoluteSearchPath(normalized) || /^[a-zA-Z]:\//.test(normalized)) {
        throw new Error(`Invalid hot update asset path: ${value}`);
    }

    const decoded = safeDecodeUri(normalized);
    if (decoded.split("/").some((segment) => segment === "..")) {
        throw new Error(`Invalid hot update asset path: ${value}`);
    }

    return normalized;
}

function safeDecodeUri(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

function normalizeUrl(url: string): string {
    return url.endsWith("/") ? url : `${url}/`;
}

function joinUrl(baseUrl: string, relativePath: string): string {
    return `${normalizeUrl(baseUrl)}${relativePath.replace(/^\/+/, "")}`;
}

function ensureTrailingSlash(value: string): string {
    return value.endsWith("/") ? value : `${value}/`;
}

function getPathDir(filePath: string): string {
    const normalized = normalizePath(filePath);
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(0, index) : "";
}

function getPathBasename(filePath: string): string {
    const normalized = normalizePath(filePath).replace(/\/+$/, "");
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(index + 1) : normalized;
}

function isAbsoluteSearchPath(path: string): boolean {
    return path.startsWith("/")
        || path.startsWith("@")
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

function normalizeProgress(current: number, total: number): number {
    if (total <= 0) {
        return current > 0 ? 1 : 0;
    }

    return Math.max(0, Math.min(1, current / total));
}

function safeGetAllResponseHeaders(xhr: XMLHttpRequest): string {
    try {
        return xhr.getAllResponseHeaders?.() ?? "";
    } catch {
        return "";
    }
}

function toBytes(data: string | ArrayBuffer | Uint8Array): Uint8Array {
    if (typeof data === "string") {
        return utf8Encode(data);
    }
    if (data instanceof Uint8Array) {
        return data;
    }
    if (ArrayBuffer.isView(data)) {
        return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }

    return new Uint8Array(data);
}

function utf8Encode(value: string): Uint8Array {
    const EncoderCtor = globalThis.TextEncoder;
    if (typeof EncoderCtor === "function") {
        return new EncoderCtor().encode(value);
    }

    const bytes: number[] = [];
    for (let index = 0; index < value.length; index++) {
        let codePoint = value.charCodeAt(index);
        if (codePoint >= 0xd800 && codePoint <= 0xdbff && index + 1 < value.length) {
            const next = value.charCodeAt(index + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
                index++;
            }
        }

        if (codePoint < 0x80) {
            bytes.push(codePoint);
        } else if (codePoint < 0x800) {
            bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
        } else if (codePoint < 0x10000) {
            bytes.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
        } else {
            bytes.push(
                0xf0 | (codePoint >> 18),
                0x80 | ((codePoint >> 12) & 0x3f),
                0x80 | ((codePoint >> 6) & 0x3f),
                0x80 | (codePoint & 0x3f)
            );
        }
    }

    return new Uint8Array(bytes);
}

function bytesToUtf8String(bytes: Uint8Array): string {
    const DecoderCtor = globalThis.TextDecoder;
    if (typeof DecoderCtor === "function") {
        return new DecoderCtor("utf-8").decode(bytes);
    }

    let binary = "";
    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return decodeURIComponent(escape(binary));
}

function bytesToBinaryString(bytes: Uint8Array): string {
    let result = "";
    for (const byte of bytes) {
        result += String.fromCharCode(byte);
    }

    return result;
}

const MD5_SHIFTS = new Uint8Array([
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]);

const MD5_CONSTANTS = Uint32Array.from({ length: 64 }, (_value, index) =>
    Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) >>> 0
);

const MD5_WORDS = new Uint32Array(16);

function md5(input: string | Uint8Array): string {
    const bytes = typeof input === "string" ? utf8Encode(input) : input;
    const originalLength = bytes.length;
    const bitLengthLow = (originalLength * 8) >>> 0;
    const bitLengthHigh = Math.floor(originalLength / 0x20000000) >>> 0;
    const paddedLength = (((originalLength + 8) >>> 6) + 1) << 6;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[originalLength] = 0x80;
    writeUint32LE(padded, paddedLength - 8, bitLengthLow);
    writeUint32LE(padded, paddedLength - 4, bitLengthHigh);

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;
    const words = MD5_WORDS;

    for (let offset = 0; offset < padded.length; offset += 64) {
        for (let index = 0; index < 16; index++) {
            words[index] = readUint32LE(padded, offset + (index << 2));
        }

        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;

        for (let index = 0; index < 64; index++) {
            let f: number;
            let g: number;
            if (index < 16) {
                f = (b & c) | (~b & d);
                g = index;
            } else if (index < 32) {
                f = (d & b) | (~d & c);
                g = (5 * index + 1) & 15;
            } else if (index < 48) {
                f = b ^ c ^ d;
                g = (3 * index + 5) & 15;
            } else {
                f = c ^ (b | ~d);
                g = (7 * index) & 15;
            }

            const temp = d;
            d = c;
            c = b;
            const sum = (a + f + MD5_CONSTANTS[index] + words[g]) >>> 0;
            b = (b + rotateLeft(sum, MD5_SHIFTS[index])) >>> 0;
            a = temp;
        }

        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }

    return `${toHexLittleEndian(a0)}${toHexLittleEndian(b0)}${toHexLittleEndian(c0)}${toHexLittleEndian(d0)}`;
}

function rotateLeft(value: number, shift: number): number {
    return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
    return (bytes[offset]
        | (bytes[offset + 1] << 8)
        | (bytes[offset + 2] << 16)
        | (bytes[offset + 3] << 24)) >>> 0;
}

function writeUint32LE(bytes: Uint8Array, offset: number, value: number): void {
    bytes[offset] = value & 0xff;
    bytes[offset + 1] = (value >>> 8) & 0xff;
    bytes[offset + 2] = (value >>> 16) & 0xff;
    bytes[offset + 3] = (value >>> 24) & 0xff;
}

function toHexLittleEndian(value: number): string {
    return [
        value & 0xff,
        (value >>> 8) & 0xff,
        (value >>> 16) & 0xff,
        (value >>> 24) & 0xff
    ].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
