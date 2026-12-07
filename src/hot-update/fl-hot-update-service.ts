import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { recordRuntimeProfilerTimelineEvent } from "../base/fl-runtime-profiler-trace";
import { HotUpdateSpeedTracker } from "./hot-update-speed-tracker";
import {
    HotUpdateActivationResult,
    HotUpdateActivationOptions,
    HotUpdateActiveState,
    HotUpdateBackend,
    HotUpdateCheckRequest,
    HotUpdateCheckResult,
    HotUpdateDownloadResult,
    HotUpdateErrorHandler,
    HotUpdateErrorInfo,
    HotUpdateProgress,
    HotUpdateProgressHandler,
    HotUpdateReleaseGate,
    HotUpdateReleaseGateResult,
    HotUpdateRollbackResult,
    HotUpdateStatus,
    HotUpdateStatusHandler,
    HotUpdateVersionInfo,
    HotUpdateVersionStore
} from "./hot-update-types";

/**
 * 框架热更新服务配置。
 */
export interface FLHotUpdateServiceOptions {
    /** 应用标识。 */
    readonly appId: string;
    /** 渠道标识。 */
    readonly channel: string;
    /** 引擎后端实现。 */
    readonly backend: HotUpdateBackend;
    /** 版本槽存储实现。 */
    readonly versionStore: HotUpdateVersionStore;
    /** 当前内置或本地资源版本。 */
    readonly localVersion?: string;
    /** 当前原生包版本。 */
    readonly nativeVersion?: string;
    /** 当前引擎版本。 */
    readonly engineVersion?: string;
    /** 激活或回滚后触发重启的回调。 */
    readonly restart?: () => void | Promise<void>;
    /** 当前时间提供器，主要用于测试。 */
    readonly now?: () => number;
}

/**
 * 当前发布门控判定所需的本地热更新版本快照。
 */
interface CurrentReleaseGateVersionSnapshot {
    /** 当前激活状态。 */
    readonly activeState: HotUpdateActiveState | null;
    /** 当前资源版本号。 */
    readonly version: string;
    /** 当前本地版本槽编号。 */
    readonly versionId: string | null;
}

export class FLHotUpdateService {
    private readonly _appId: string;
    private readonly _channel: string;
    private readonly _backend: HotUpdateBackend;
    private readonly _versionStore: HotUpdateVersionStore;
    private readonly _localVersion?: string;
    private readonly _nativeVersion?: string;
    private readonly _engineVersion?: string;
    private readonly _restart?: () => void | Promise<void>;
    private readonly _now: () => number;
    private readonly _statusHandlers = new Set<HotUpdateStatusHandler>();
    private readonly _progressHandlers = new Set<HotUpdateProgressHandler>();
    private readonly _errorHandlers = new Set<HotUpdateErrorHandler>();
    private readonly _speedTracker = new HotUpdateSpeedTracker();
    private _status: HotUpdateStatus = "idle";
    private _lastCheckResult: HotUpdateCheckResult | null = null;
    private _lastProgressTracePercent = -1;

    constructor(options: FLHotUpdateServiceOptions) {
        if (!options.appId) {
            throw new FlFrameworkException("Hot update appId is invalid.");
        }
        if (!options.channel) {
            throw new FlFrameworkException("Hot update channel is invalid.");
        }
        if (!options.backend) {
            throw new FlFrameworkException("Hot update backend is invalid.");
        }
        if (!options.versionStore) {
            throw new FlFrameworkException("Hot update version store is invalid.");
        }

        this._appId = options.appId;
        this._channel = options.channel;
        this._backend = options.backend;
        this._versionStore = options.versionStore;
        this._localVersion = options.localVersion;
        this._nativeVersion = options.nativeVersion;
        this._engineVersion = options.engineVersion;
        this._restart = options.restart;
        this._now = options.now ?? (() => Date.now());
    }

    get status(): HotUpdateStatus {
        return this._status;
    }

    async checkForUpdate(): Promise<HotUpdateCheckResult> {
        this.setStatus("checking");
        try {
            const result = await this._backend.checkForUpdate(this.createCheckRequest());
            this._lastCheckResult = result;
            if (!result.supported) {
                this.setStatus("unsupported");
                return result;
            }

            this.setStatus(result.hasUpdate ? "update_available" : "up_to_date");
            return result;
        } catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "check_version",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }

    async preDownload(): Promise<HotUpdateDownloadResult> {
        const checkResult = await this.requireUpdateCheck();
        this.setStatus("downloading");
        try {
            const result = await this._backend.downloadUpdate({
                checkResult,
                mode: "preload",
                versionId: this.resolveDownloadVersionId(checkResult)
            }, (progress) => this.emitProgress(progress));
            await this._versionStore.saveVersion(this.createVersionInfo(result, "ready", "unknown"));
            this.setStatus("candidate_ready");
            return result;
        } catch (error) {
            this.handleFailure("download_failed", {
                message: this.formatError(error),
                phase: "download_assets",
                status: "download_failed",
                cause: error
            });
            throw error;
        }
    }

    async downloadAndActivate(): Promise<HotUpdateActivationResult> {
        const downloadResult = await this.preDownload();
        return this.activate(downloadResult.versionId);
    }

    async activate(versionId: string, options: HotUpdateActivationOptions = {}): Promise<HotUpdateActivationResult> {
        const version = await this.requireVersion(versionId);
        this.setStatus("activating");

        try {
            const applyRuntime = options.applyRuntime !== false;
            const restart = options.restart !== false;
            const previousActive = await this._versionStore.getActiveState();
            const isReactivatingSameVersion = previousActive?.activeVersionId === versionId;
            const previousVersionId = isReactivatingSameVersion
                ? (previousActive?.previousVersionId ?? null)
                : (previousActive?.activeVersionId ?? null);
            const now = this._now();

            if (!isReactivatingSameVersion && previousVersionId) {
                const previousVersion = await this._versionStore.getVersion(previousVersionId);
                if (previousVersion) {
                    await this._versionStore.saveVersion({
                        ...previousVersion,
                        lastUsedAt: now,
                        status: "previous"
                    });
                }
            }

            const activeVersion: HotUpdateVersionInfo = {
                ...version,
                activatedAt: now,
                health: "pending",
                lastUsedAt: now,
                status: "active"
            };
            await this._versionStore.saveVersion(activeVersion);
            await this._versionStore.writeActiveState({
                activeVersionId: activeVersion.versionId,
                activatedAt: now,
                pendingHealthBoots: 0,
                previousVersionId,
                requiresHealthCheck: true,
                searchPaths: [...activeVersion.searchPaths]
            });
            if (applyRuntime) {
                await this._backend.applyVersion?.(activeVersion, {
                    reason: "activate"
                });
            }

            this.setStatus("active_pending_health");
            if (restart) {
                await this.invokeRestart();
            }
            return {
                activeVersionId: activeVersion.versionId,
                previousVersionId,
                restartRequired: restart && !!this._restart
            };
        } catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "activate",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }

    async activateLatestReady(): Promise<HotUpdateActivationResult> {
        const versions = await this._versionStore.listVersions();
        const latestReady = versions
            .filter((version) => version.status === "ready" || version.status === "candidate")
            .sort((left, right) => right.createdAt - left.createdAt)[0];
        if (!latestReady) {
            throw new FlFrameworkException("No ready hot update version can be activated.");
        }

        return this.activate(latestReady.versionId);
    }

    async rollback(): Promise<HotUpdateRollbackResult> {
        const activeState = await this._versionStore.getActiveState();
        if (!activeState?.previousVersionId) {
            return this.rollbackToEmbedded();
        }

        return this.rollbackTo(activeState.previousVersionId);
    }

    async rollbackTo(versionId: string): Promise<HotUpdateRollbackResult> {
        const targetVersion = await this.requireVersion(versionId);
        const activeState = await this._versionStore.getActiveState();
        const rolledBackFrom = activeState?.activeVersionId ?? null;
        this.setStatus("rolling_back");

        try {
            const now = this._now();
            if (rolledBackFrom) {
                const currentActive = await this._versionStore.getVersion(rolledBackFrom);
                if (currentActive) {
                    await this._versionStore.saveVersion({
                        ...currentActive,
                        health: "broken",
                        lastUsedAt: now,
                        status: "broken"
                    });
                }
            }

            const activeVersion: HotUpdateVersionInfo = {
                ...targetVersion,
                activatedAt: now,
                health: "pending",
                lastUsedAt: now,
                status: "active"
            };
            const fallbackPreviousVersionId = await this.resolveFallbackPreviousVersionId(activeVersion, rolledBackFrom);
            await this._versionStore.saveVersion(activeVersion);
            await this._versionStore.writeActiveState({
                activeVersionId: activeVersion.versionId,
                activatedAt: now,
                pendingHealthBoots: 0,
                previousVersionId: fallbackPreviousVersionId,
                requiresHealthCheck: true,
                searchPaths: [...activeVersion.searchPaths]
            });
            await this._backend.applyVersion?.(activeVersion, {
                reason: "rollback"
            });

            this.setStatus("active_pending_health");
            await this.invokeRestart();
            return {
                activeVersionId: activeVersion.versionId,
                embedded: false,
                restartRequired: !!this._restart,
                rolledBackFrom
            };
        } catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "rollback",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }

    async rollbackToEmbedded(): Promise<HotUpdateRollbackResult> {
        const activeState = await this._versionStore.getActiveState();
        const rolledBackFrom = activeState?.activeVersionId ?? null;
        this.setStatus("rolling_back");

        try {
            if (rolledBackFrom) {
                const currentActive = await this._versionStore.getVersion(rolledBackFrom);
                if (currentActive) {
                    await this._versionStore.saveVersion({
                        ...currentActive,
                        health: "broken",
                        lastUsedAt: this._now(),
                        status: "broken"
                    });
                }
            }

            await this._versionStore.clearActiveState();
            await this._backend.rollbackToEmbedded?.({
                reason: "rollback_to_embedded"
            });
            this.setStatus("active_healthy");
            await this.invokeRestart();
            return {
                activeVersionId: null,
                embedded: true,
                restartRequired: !!this._restart,
                rolledBackFrom
            };
        } catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "rollback",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }

    async resume(): Promise<HotUpdateDownloadResult> {
        if (!this._backend.resumeUpdate) {
            return this.preDownload();
        }

        const checkResult = await this.requireUpdateCheck();
        this.setStatus("downloading");
        try {
            const result = await this._backend.resumeUpdate({
                checkResult,
                mode: "resume",
                versionId: this.resolveDownloadVersionId(checkResult)
            }, (progress) => this.emitProgress(progress));
            await this._versionStore.saveVersion(this.createVersionInfo(result, "ready", "unknown"));
            this.setStatus("candidate_ready");
            return result;
        } catch (error) {
            this.handleFailure("download_failed", {
                message: this.formatError(error),
                phase: "download_assets",
                status: "download_failed",
                cause: error
            });
            throw error;
        }
    }

    async executeReleaseGate(gate: HotUpdateReleaseGate): Promise<HotUpdateReleaseGateResult> {
        const preflightResult = await this.evaluateReleaseGateBeforeExecute(gate);
        if (preflightResult) {
            return preflightResult;
        }

        switch (gate.phase) {
            case "disabled":
                return this.createReleaseGateResult(gate, "skipped", "Hot update release gate is disabled.");
            case "preload":
                return this.executePreloadGate(gate);
            case "activate":
                return this.executeActivateGate(gate, gate.allowDownloadOnActivate === true);
            case "force_activate":
                return this.executeActivateGate(gate, true);
            case "rollback":
                return this.executeRollbackGate(gate);
            case "rollback_to_embedded":
                return this.executeRollbackToEmbeddedGate(gate);
            default:
                throw new FlFrameworkException(`Hot update release gate phase is invalid: ${(gate as HotUpdateReleaseGate).phase}`);
        }
    }

    async markActiveVersionHealthy(): Promise<void> {
        const activeState = await this._versionStore.getActiveState();
        if (!activeState?.activeVersionId) {
            return;
        }

        const version = await this._versionStore.getVersion(activeState.activeVersionId);
        if (version) {
            await this._versionStore.saveVersion({
                ...version,
                health: "healthy",
                lastUsedAt: this._now(),
                status: "active"
            });
        }

        await this._versionStore.writeActiveState({
            ...activeState,
            pendingHealthBoots: 0,
            requiresHealthCheck: false
        });
        this.setStatus("active_healthy");
    }

    listVersions(): Promise<HotUpdateVersionInfo[]> {
        return this._versionStore.listVersions();
    }

    getActiveVersion(): Promise<HotUpdateVersionInfo | null> {
        return this._versionStore.getActiveState()
            .then((state) => state?.activeVersionId ? this._versionStore.getVersion(state.activeVersionId) : null);
    }

    getLatestReadyVersion(): Promise<HotUpdateVersionInfo | null> {
        return this._versionStore.listVersions().then((versions) =>
            versions
                .filter((version) => version.status === "ready" || version.status === "candidate")
                .sort((left, right) => right.createdAt - left.createdAt)[0] ?? null
        );
    }

    private async resolveFallbackPreviousVersionId(
        targetVersion: HotUpdateVersionInfo,
        brokenVersionId: string | null
    ): Promise<string | null> {
        const versions = await this._versionStore.listVersions();
        const fallback = versions
            .filter((candidate) =>
                candidate.versionId !== targetVersion.versionId
                && candidate.versionId !== brokenVersionId
                && candidate.status !== "broken"
                && candidate.health !== "broken"
                && candidate.createdAt <= targetVersion.createdAt
            )
            .sort((left, right) => right.createdAt - left.createdAt)[0];
        return fallback?.versionId ?? null;
    }

    onStatusChanged(handler: HotUpdateStatusHandler): () => void {
        this._statusHandlers.add(handler);
        return () => this._statusHandlers.delete(handler);
    }

    onProgress(handler: HotUpdateProgressHandler): () => void {
        this._progressHandlers.add(handler);
        return () => this._progressHandlers.delete(handler);
    }

    onError(handler: HotUpdateErrorHandler): () => void {
        this._errorHandlers.add(handler);
        return () => this._errorHandlers.delete(handler);
    }

    dispose(): void {
        this._statusHandlers.clear();
        this._progressHandlers.clear();
        this._errorHandlers.clear();
        this._backend.dispose?.();
    }

    private createCheckRequest(): HotUpdateCheckRequest {
        return {
            appId: this._appId,
            channel: this._channel,
            engineVersion: this._engineVersion,
            localVersion: this._localVersion,
            nativeVersion: this._nativeVersion
        };
    }

    private async evaluateReleaseGateBeforeExecute(gate: HotUpdateReleaseGate): Promise<HotUpdateReleaseGateResult | null> {
        const current = await this.resolveCurrentReleaseGateVersion();
        if (!this.releaseGateAppliesToCurrentVersion(gate, current)) {
            return this.createReleaseGateResult(gate, "skipped", "Release gate does not apply to current hot update version.", {
                targetVersion: gate.targetVersion ?? current.version,
                targetVersionId: gate.targetVersionId ?? current.versionId
            });
        }

        if (this.isReleaseGateTargetAlreadyActive(gate, current)) {
            return this.createReleaseGateResult(gate, "up_to_date", "Current hot update version already matches release gate target.", {
                targetVersion: gate.targetVersion ?? current.version,
                targetVersionId: gate.targetVersionId ?? current.versionId
            });
        }

        return null;
    }

    private async resolveCurrentReleaseGateVersion(): Promise<CurrentReleaseGateVersionSnapshot> {
        const activeState = await this._versionStore.getActiveState();
        const activeVersion = activeState?.activeVersionId
            ? await this._versionStore.getVersion(activeState.activeVersionId)
            : null;
        return {
            activeState,
            version: activeVersion?.version ?? this._localVersion ?? "",
            versionId: activeVersion?.versionId ?? activeState?.activeVersionId ?? null
        };
    }

    private releaseGateAppliesToCurrentVersion(
        gate: HotUpdateReleaseGate,
        current: CurrentReleaseGateVersionSnapshot
    ): boolean {
        if (gate.appliesToVersions?.length && !gate.appliesToVersions.includes(current.version)) {
            return false;
        }
        if (gate.appliesToVersionIds?.length && (!current.versionId || !gate.appliesToVersionIds.includes(current.versionId))) {
            return false;
        }

        return true;
    }

    private isReleaseGateTargetAlreadyActive(
        gate: HotUpdateReleaseGate,
        current: CurrentReleaseGateVersionSnapshot
    ): boolean {
        if (gate.phase === "rollback_to_embedded") {
            return !current.activeState?.activeVersionId;
        }

        if (gate.phase !== "activate" && gate.phase !== "force_activate" && gate.phase !== "rollback") {
            return false;
        }

        if (gate.targetVersionId && current.versionId === gate.targetVersionId) {
            return true;
        }
        if (gate.targetVersion && (current.version === gate.targetVersion || current.versionId === gate.targetVersion)) {
            return true;
        }

        return false;
    }

    private async executePreloadGate(gate: HotUpdateReleaseGate): Promise<HotUpdateReleaseGateResult> {
        const readyVersion = await this.findReleaseGateVersion(gate, ["ready", "candidate"]);
        if (readyVersion) {
            return this.createReleaseGateResult(gate, "preloaded", "Release gate target has already been preloaded.", {
                targetVersion: readyVersion.version,
                targetVersionId: readyVersion.versionId
            });
        }

        const checkResult = await this.checkForUpdate();
        if (!checkResult.supported) {
            return this.createReleaseGateResult(gate, "unsupported", "Hot update is unsupported in current runtime.", {
                checkResult
            });
        }
        if (!checkResult.hasUpdate) {
            return this.createReleaseGateResult(gate, "up_to_date", "Hot update is already up to date.", {
                checkResult,
                targetVersion: checkResult.remoteVersion
            });
        }
        if (!this.checkResultMatchesGate(checkResult, gate)) {
            return this.createReleaseGateResult(gate, "skipped", "Remote hot update version does not match release gate.", {
                checkResult,
                targetVersion: checkResult.remoteVersion,
                targetVersionId: checkResult.remoteVersionId
            });
        }

        const downloadResult = gate.resumeDownload ? await this.resume() : await this.preDownload();
        return this.createReleaseGateResult(gate, "preloaded", "Hot update version has been preloaded.", {
            checkResult,
            downloadResult,
            targetVersion: downloadResult.version,
            targetVersionId: downloadResult.versionId
        });
    }

    private async executeActivateGate(gate: HotUpdateReleaseGate, allowDownload: boolean): Promise<HotUpdateReleaseGateResult> {
        const readyVersion = await this.findReleaseGateVersion(gate, ["ready", "candidate"]);
        if (readyVersion) {
            const activationResult = await this.activate(readyVersion.versionId);
            return this.createReleaseGateResult(gate, "activated", "Ready hot update version has been activated.", {
                activationResult,
                targetVersion: readyVersion.version,
                targetVersionId: readyVersion.versionId
            });
        }
        if (!allowDownload) {
            return this.createReleaseGateResult(gate, "waiting_for_download", "Release gate target is not downloaded yet.", {
                targetVersion: gate.targetVersion ?? null,
                targetVersionId: gate.targetVersionId ?? null
            });
        }

        const checkResult = await this.checkForUpdate();
        if (!checkResult.supported) {
            return this.createReleaseGateResult(gate, "unsupported", "Hot update is unsupported in current runtime.", {
                checkResult
            });
        }
        if (!checkResult.hasUpdate) {
            return this.createReleaseGateResult(gate, "up_to_date", "Hot update is already up to date.", {
                checkResult,
                targetVersion: checkResult.remoteVersion
            });
        }
        if (!this.checkResultMatchesGate(checkResult, gate)) {
            return this.createReleaseGateResult(gate, "skipped", "Remote hot update version does not match release gate.", {
                checkResult,
                targetVersion: checkResult.remoteVersion,
                targetVersionId: checkResult.remoteVersionId
            });
        }

        const downloadResult = gate.resumeDownload ? await this.resume() : await this.preDownload();
        const activationResult = await this.activate(downloadResult.versionId);
        return this.createReleaseGateResult(gate, "activated", "Hot update version has been downloaded and activated.", {
            activationResult,
            checkResult,
            downloadResult,
            targetVersion: downloadResult.version,
            targetVersionId: downloadResult.versionId
        });
    }

    private async executeRollbackGate(gate: HotUpdateReleaseGate): Promise<HotUpdateReleaseGateResult> {
        const targetVersion = gate.targetVersion || gate.targetVersionId
            ? await this.findReleaseGateVersion(gate, ["ready", "candidate", "active", "previous"])
            : null;
        const rollbackResult = targetVersion
            ? await this.rollbackTo(targetVersion.versionId)
            : await this.rollback();
        return this.createReleaseGateResult(gate, "rolled_back", "Hot update version has been rolled back.", {
            rollbackResult,
            targetVersion: targetVersion?.version ?? null,
            targetVersionId: targetVersion?.versionId ?? rollbackResult.activeVersionId
        });
    }

    private async executeRollbackToEmbeddedGate(gate: HotUpdateReleaseGate): Promise<HotUpdateReleaseGateResult> {
        const rollbackResult = await this.rollbackToEmbedded();
        return this.createReleaseGateResult(gate, "rolled_back", "Hot update has been rolled back to embedded resources.", {
            rollbackResult
        });
    }

    private async findReleaseGateVersion(
        gate: HotUpdateReleaseGate,
        statuses: readonly HotUpdateVersionInfo["status"][]
    ): Promise<HotUpdateVersionInfo | null> {
        const versions = await this._versionStore.listVersions();
        const candidates = versions
            .filter((version) => statuses.includes(version.status))
            .filter((version) => version.health !== "broken" && version.status !== "broken")
            .sort((left, right) => right.createdAt - left.createdAt);
        if (gate.targetVersionId) {
            return candidates.find((version) => version.versionId === gate.targetVersionId) ?? null;
        }
        if (gate.targetVersion) {
            return candidates.find((version) =>
                version.version === gate.targetVersion || version.versionId === gate.targetVersion
            ) ?? null;
        }

        return candidates[0] ?? null;
    }

    private checkResultMatchesGate(checkResult: HotUpdateCheckResult, gate: HotUpdateReleaseGate): boolean {
        const candidates = new Set<string>();
        for (const candidate of [
            checkResult.remoteVersion,
            checkResult.remoteVersionId,
            checkResult.manifest?.version,
            checkResult.manifest?.versionId,
            checkResult.manifest?.manifestHash
        ]) {
            if (candidate) {
                candidates.add(candidate);
            }
        }

        if (gate.targetVersion && !candidates.has(gate.targetVersion)) {
            return false;
        }
        if (gate.targetVersionId && !candidates.has(gate.targetVersionId)) {
            return false;
        }

        return true;
    }

    private createReleaseGateResult(
        gate: HotUpdateReleaseGate,
        action: HotUpdateReleaseGateResult["action"],
        message: string,
        values: Partial<HotUpdateReleaseGateResult> = {}
    ): HotUpdateReleaseGateResult {
        return {
            action,
            message,
            phase: gate.phase,
            targetVersion: values.targetVersion ?? gate.targetVersion ?? null,
            targetVersionId: values.targetVersionId ?? gate.targetVersionId ?? null,
            activationResult: values.activationResult,
            checkResult: values.checkResult,
            downloadResult: values.downloadResult,
            rollbackResult: values.rollbackResult
        };
    }

    private async requireUpdateCheck(): Promise<HotUpdateCheckResult> {
        const checkResult = this._lastCheckResult ?? await this.checkForUpdate();
        if (!checkResult.supported) {
            throw new FlFrameworkException("Hot update is unsupported in current runtime.");
        }
        if (!checkResult.hasUpdate) {
            throw new FlFrameworkException("No hot update is available.");
        }

        return checkResult;
    }

    private async requireVersion(versionId: string): Promise<HotUpdateVersionInfo> {
        if (!versionId) {
            throw new FlFrameworkException("Hot update versionId is invalid.");
        }

        const version = await this._versionStore.getVersion(versionId);
        if (!version) {
            throw new FlFrameworkException(`Hot update version does not exist: ${versionId}`);
        }

        return version;
    }

    private createVersionInfo(result: HotUpdateDownloadResult, status: HotUpdateVersionInfo["status"], health: HotUpdateVersionInfo["health"]): HotUpdateVersionInfo {
        const now = this._now();
        return {
            activatedAt: null,
            channel: this._channel,
            createdAt: now,
            downloadedBytes: result.downloadedBytes,
            downloadedFiles: result.downloadedFiles,
            engineVersion: result.manifest?.engineVersion ?? this._engineVersion ?? null,
            health,
            lastUsedAt: null,
            manifestHash: result.manifestHash,
            nativeVersion: result.manifest?.nativeVersion ?? this._nativeVersion ?? null,
            searchPaths: [...result.searchPaths],
            status,
            totalBytes: result.totalBytes,
            totalFiles: result.totalFiles,
            version: result.version,
            versionId: result.versionId
        };
    }

    private resolveDownloadVersionId(checkResult: HotUpdateCheckResult): string {
        return this.sanitizeVersionId(
            checkResult.remoteVersionId
            ?? checkResult.manifest?.versionId
            ?? checkResult.manifest?.manifestHash
            ?? checkResult.remoteVersion
            ?? "candidate"
        );
    }

    private sanitizeVersionId(value: string): string {
        const sanitized = value.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
        return sanitized || "candidate";
    }

    private async invokeRestart(): Promise<void> {
        if (!this._restart) {
            return;
        }

        await this._restart();
    }

    private setStatus(status: HotUpdateStatus): void {
        const previousStatus = this._status;
        this._status = status;
        if (status === "downloading") {
            this._lastProgressTracePercent = -1;
            this._speedTracker.reset(this._now());
        }
        this.traceTimeline(`hotUpdate.status.${status}`, {
            previousStatus,
            status
        }, status === "failed" || status === "download_failed" ? "error" : "info");
        for (const handler of Array.from(this._statusHandlers)) {
            handler(status, previousStatus);
        }
    }

    private emitProgress(progress: HotUpdateProgress): void {
        const sampled = this._speedTracker.sample(
            progress.downloadedBytes,
            progress.totalBytes,
            this._now(),
            progress.isResuming
        );
        const resolvedSpeed = sampled.bytesPerSecond > 0 ? sampled.bytesPerSecond : progress.speedBytesPerSecond;
        const resolvedEta = sampled.etaSeconds !== null ? sampled.etaSeconds : progress.estimatedRemainingSeconds;
        const enriched: HotUpdateProgress = {
            ...progress,
            speedBytesPerSecond: resolvedSpeed,
            bytesPerSecond: progress.bytesPerSecond ?? resolvedSpeed,
            averageBytesPerSecond: progress.averageBytesPerSecond ?? sampled.averageBytesPerSecond,
            estimatedRemainingSeconds: resolvedEta,
            etaSeconds: progress.etaSeconds !== undefined ? progress.etaSeconds : resolvedEta
        };
        this.traceProgress(enriched);
        for (const handler of Array.from(this._progressHandlers)) {
            handler(enriched);
        }
    }

    private handleFailure(status: HotUpdateStatus, error: HotUpdateErrorInfo): void {
        this.setStatus(status);
        this.traceTimeline("hotUpdate.failed", {
            assetId: error.assetId ?? "",
            code: error.code ?? "",
            curleCode: error.curleCode ?? "",
            curlmCode: error.curlmCode ?? "",
            message: error.message,
            phase: error.phase ?? "",
            status: error.status
        }, "error");
        for (const handler of Array.from(this._errorHandlers)) {
            handler(error);
        }
    }

    private traceProgress(progress: HotUpdateProgress): void {
        const percent = Math.floor(Math.max(progress.percentByBytes, progress.percentByFile) * 100);
        if (percent < 100 && percent < this._lastProgressTracePercent + 5 && progress.retryCount === 0 && !progress.isResuming) {
            return;
        }

        this._lastProgressTracePercent = percent;
        this.traceTimeline("hotUpdate.download.progress", {
            currentAssetId: progress.currentAssetId,
            downloadedBytes: progress.downloadedBytes,
            downloadedFiles: progress.downloadedFiles,
            estimatedRemainingSeconds: progress.estimatedRemainingSeconds,
            isResuming: progress.isResuming,
            percent,
            phase: progress.phase,
            retryCount: progress.retryCount,
            speedBytesPerSecond: progress.speedBytesPerSecond,
            totalBytes: progress.totalBytes,
            totalFiles: progress.totalFiles
        });
    }

    private traceTimeline(name: string, data: Readonly<Record<string, unknown>>, severity: "info" | "warning" | "error" = "info"): void {
        recordRuntimeProfilerTimelineEvent({
            category: "hotUpdate",
            data: {
                appId: this._appId,
                channel: this._channel,
                ...data
            },
            name,
            ownerId: `${this._appId}:${this._channel}`,
            ownerType: "hot-update",
            severity,
            source: "FLHotUpdateService",
            tags: ["hot-update", this._channel]
        });
    }

    private formatError(error: unknown): string {
        if (error instanceof Error) {
            return error.message;
        }

        return String(error);
    }
}
