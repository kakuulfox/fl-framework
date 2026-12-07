import { FlFrameworkException, recordRuntimeProfilerTimelineEvent, decodeUtf8, encodeUtf8, FLLogger } from './fl-framework.mjs';

/**
 * 零堆分配的热更新滑动窗口网速与剩余时间（ETA）统计器。
 * 自动扣除断点续传已存在于本地的基线字节，避免续传启动瞬间出现虚高网速。
 */
class HotUpdateSpeedTracker {
    _capacity;
    _windowMs;
    _sampleBytes;
    _sampleTimes;
    _head = 0;
    _count = 0;
    _started = false;
    _hasProgressSample = false;
    _sessionStartMs = 0;
    _baselineBytes = 0;
    _lastObservedBytes = 0;
    /**
     * 创建滑动窗口网速统计器。
     * @param options 窗口大小与容量配置。
     */
    constructor(options = {}) {
        this._capacity = Math.max(4, Math.floor(options.maxSamples ?? 16));
        this._windowMs = Math.max(250, Math.floor(options.windowMs ?? 3000));
        this._sampleBytes = new Float64Array(this._capacity);
        this._sampleTimes = new Float64Array(this._capacity);
    }
    /**
     * 重置统计器状态（在开始新一轮下载会话时调用）。
     * @param nowMs 当前毫秒时间戳。
     */
    reset(nowMs = Date.now()) {
        this._head = 0;
        this._count = 0;
        this._started = true;
        this._hasProgressSample = false;
        this._sessionStartMs = nowMs;
        this._baselineBytes = 0;
        this._lastObservedBytes = 0;
        this.pushSample(0, nowMs);
    }
    /**
     * 记录断点续传本地命中跳过的文件字节（计入基线，不计入实时网络带宽）。
     * @param cachedTotalBytes 当前累计已跳过的本地缓存字节数。
     * @param totalBytes 总目标字节数。
     * @param nowMs 当前毫秒时间戳。
     * @returns 当前网速与 ETA 快照。
     */
    recordResumedBaseline(cachedTotalBytes, totalBytes, nowMs = Date.now()) {
        const clamped = Math.max(0, cachedTotalBytes);
        this._started = true;
        this._sessionStartMs = nowMs;
        if (clamped > this._baselineBytes) {
            this._baselineBytes = clamped;
        }
        if (clamped > this._lastObservedBytes) {
            this._lastObservedBytes = clamped;
        }
        this._head = 0;
        this._count = 0;
        this.pushSample(0, nowMs);
        const remaining = Math.max(0, totalBytes - clamped);
        return {
            bytesPerSecond: 0,
            averageBytesPerSecond: 0,
            etaSeconds: remaining === 0 ? 0 : null
        };
    }
    /**
     * 采样最新累计已下载字节数并计算瞬时网速、平均网速与预计剩余秒数。
     * @param downloadedBytes 当前总已就绪字节数。
     * @param totalBytes 本次更新总字节数。
     * @param nowMs 当前毫秒时间戳。
     * @param isResumingFirstSample 若当前采样来自续传恢复首包，将其增量为基线处理。
     * @returns 网速与 ETA 计算结果。
     */
    sample(downloadedBytes, totalBytes, nowMs = Date.now(), isResumingFirstSample = false) {
        const safeDownloaded = Math.max(0, downloadedBytes);
        const safeTotal = Math.max(safeDownloaded, totalBytes);
        const remainingBytes = Math.max(0, safeTotal - safeDownloaded);
        if (!this._started) {
            this.reset(nowMs);
        }
        if (!this._hasProgressSample) {
            this._hasProgressSample = true;
            if (isResumingFirstSample && safeDownloaded > 0 && this._baselineBytes === 0) {
                this._baselineBytes = safeDownloaded;
                this._sessionStartMs = nowMs;
                this._head = 0;
                this._count = 0;
                this.pushSample(0, nowMs);
            }
        }
        this._lastObservedBytes = safeDownloaded;
        const netBytes = Math.max(0, safeDownloaded - this._baselineBytes);
        this.pushSample(netBytes, nowMs);
        const sessionElapsedSec = (nowMs - this._sessionStartMs) / 1000;
        const averageBytesPerSecond = netBytes > 0 && sessionElapsedSec > 0
            ? Math.round(netBytes / Math.max(0.001, sessionElapsedSec))
            : 0;
        let windowSpeed = 0;
        if (this._count >= 2) {
            const newestIdx = (this._head + this._count - 1) % this._capacity;
            const newestBytes = this._sampleBytes[newestIdx];
            const newestTime = this._sampleTimes[newestIdx];
            let anchorIdx = this._head;
            for (let i = 0; i < this._count - 1; i++) {
                const idx = (this._head + i) % this._capacity;
                anchorIdx = idx;
                if (newestTime - this._sampleTimes[idx] <= this._windowMs) {
                    break;
                }
            }
            const dtSec = (newestTime - this._sampleTimes[anchorIdx]) / 1000;
            const dBytes = newestBytes - this._sampleBytes[anchorIdx];
            if (dtSec > 0 && dBytes >= 0) {
                windowSpeed = Math.round(dBytes / dtSec);
            }
        }
        const bytesPerSecond = windowSpeed > 0 ? windowSpeed : averageBytesPerSecond;
        const etaSeconds = remainingBytes === 0
            ? 0
            : (bytesPerSecond > 0 ? Math.ceil(remainingBytes / bytesPerSecond) : null);
        return {
            bytesPerSecond,
            averageBytesPerSecond,
            etaSeconds
        };
    }
    pushSample(netBytes, nowMs) {
        if (this._count > 0) {
            const lastIdx = (this._head + this._count - 1) % this._capacity;
            // 同一毫秒内的多次高频回调直接合并更新最新采样点
            if (nowMs <= this._sampleTimes[lastIdx]) {
                this._sampleBytes[lastIdx] = netBytes;
                return;
            }
        }
        if (this._count < this._capacity) {
            const writeIdx = (this._head + this._count) % this._capacity;
            this._sampleBytes[writeIdx] = netBytes;
            this._sampleTimes[writeIdx] = nowMs;
            this._count++;
        }
        else {
            this._sampleBytes[this._head] = netBytes;
            this._sampleTimes[this._head] = nowMs;
            this._head = (this._head + 1) % this._capacity;
        }
    }
}
/**
 * 将字节每秒网速格式化为适合热更进度条展示的可读文本（如 `"2.45 MB/s"`、`"512 KB/s"`）。
 * @param bytesPerSecond 字节每秒数值。
 * @returns 可读网速字符串。
 */
function formatHotUpdateSpeed(bytesPerSecond) {
    if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) {
        return "0 B/s";
    }
    if (bytesPerSecond < 1024) {
        return `${Math.round(bytesPerSecond)} B/s`;
    }
    const kb = bytesPerSecond / 1024;
    if (kb < 1024) {
        return kb >= 100 ? `${Math.round(kb)} KB/s` : `${kb.toFixed(1)} KB/s`;
    }
    const mb = kb / 1024;
    if (mb < 1024) {
        return `${mb.toFixed(2)} MB/s`;
    }
    const gb = mb / 1024;
    return `${gb.toFixed(2)} GB/s`;
}
/**
 * 将预计剩余秒数格式化为 `MM:SS` 或 `HH:MM:SS` 文本；未知时返回 `"--:--"`。
 * @param etaSeconds 预计剩余秒数。
 * @returns 格式化倒计时字符串。
 */
function formatHotUpdateEta(etaSeconds) {
    if (etaSeconds == null || !Number.isFinite(etaSeconds) || etaSeconds < 0) {
        return "--:--";
    }
    const total = Math.ceil(etaSeconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    if (hours > 0) {
        const hh = String(hours).padStart(2, "0");
        return `${hh}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
}

class FLHotUpdateService {
    _appId;
    _channel;
    _backend;
    _versionStore;
    _localVersion;
    _nativeVersion;
    _engineVersion;
    _restart;
    _now;
    _statusHandlers = new Set();
    _progressHandlers = new Set();
    _errorHandlers = new Set();
    _speedTracker = new HotUpdateSpeedTracker();
    _status = "idle";
    _lastCheckResult = null;
    _lastProgressTracePercent = -1;
    constructor(options) {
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
    get status() {
        return this._status;
    }
    async checkForUpdate() {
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
        }
        catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "check_version",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }
    async preDownload() {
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
        }
        catch (error) {
            this.handleFailure("download_failed", {
                message: this.formatError(error),
                phase: "download_assets",
                status: "download_failed",
                cause: error
            });
            throw error;
        }
    }
    async downloadAndActivate() {
        const downloadResult = await this.preDownload();
        return this.activate(downloadResult.versionId);
    }
    async activate(versionId, options = {}) {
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
            const activeVersion = {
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
        }
        catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "activate",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }
    async activateLatestReady() {
        const versions = await this._versionStore.listVersions();
        const latestReady = versions
            .filter((version) => version.status === "ready" || version.status === "candidate")
            .sort((left, right) => right.createdAt - left.createdAt)[0];
        if (!latestReady) {
            throw new FlFrameworkException("No ready hot update version can be activated.");
        }
        return this.activate(latestReady.versionId);
    }
    async rollback() {
        const activeState = await this._versionStore.getActiveState();
        if (!activeState?.previousVersionId) {
            return this.rollbackToEmbedded();
        }
        return this.rollbackTo(activeState.previousVersionId);
    }
    async rollbackTo(versionId) {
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
            const activeVersion = {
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
        }
        catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "rollback",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }
    async rollbackToEmbedded() {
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
        }
        catch (error) {
            this.handleFailure("failed", {
                message: this.formatError(error),
                phase: "rollback",
                status: "failed",
                cause: error
            });
            throw error;
        }
    }
    async resume() {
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
        }
        catch (error) {
            this.handleFailure("download_failed", {
                message: this.formatError(error),
                phase: "download_assets",
                status: "download_failed",
                cause: error
            });
            throw error;
        }
    }
    async executeReleaseGate(gate) {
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
                throw new FlFrameworkException(`Hot update release gate phase is invalid: ${gate.phase}`);
        }
    }
    async markActiveVersionHealthy() {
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
    listVersions() {
        return this._versionStore.listVersions();
    }
    getActiveVersion() {
        return this._versionStore.getActiveState()
            .then((state) => state?.activeVersionId ? this._versionStore.getVersion(state.activeVersionId) : null);
    }
    getLatestReadyVersion() {
        return this._versionStore.listVersions().then((versions) => versions
            .filter((version) => version.status === "ready" || version.status === "candidate")
            .sort((left, right) => right.createdAt - left.createdAt)[0] ?? null);
    }
    async resolveFallbackPreviousVersionId(targetVersion, brokenVersionId) {
        const versions = await this._versionStore.listVersions();
        const fallback = versions
            .filter((candidate) => candidate.versionId !== targetVersion.versionId
            && candidate.versionId !== brokenVersionId
            && candidate.status !== "broken"
            && candidate.health !== "broken"
            && candidate.createdAt <= targetVersion.createdAt)
            .sort((left, right) => right.createdAt - left.createdAt)[0];
        return fallback?.versionId ?? null;
    }
    onStatusChanged(handler) {
        this._statusHandlers.add(handler);
        return () => this._statusHandlers.delete(handler);
    }
    onProgress(handler) {
        this._progressHandlers.add(handler);
        return () => this._progressHandlers.delete(handler);
    }
    onError(handler) {
        this._errorHandlers.add(handler);
        return () => this._errorHandlers.delete(handler);
    }
    dispose() {
        this._statusHandlers.clear();
        this._progressHandlers.clear();
        this._errorHandlers.clear();
        this._backend.dispose?.();
    }
    createCheckRequest() {
        return {
            appId: this._appId,
            channel: this._channel,
            engineVersion: this._engineVersion,
            localVersion: this._localVersion,
            nativeVersion: this._nativeVersion
        };
    }
    async evaluateReleaseGateBeforeExecute(gate) {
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
    async resolveCurrentReleaseGateVersion() {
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
    releaseGateAppliesToCurrentVersion(gate, current) {
        if (gate.appliesToVersions?.length && !gate.appliesToVersions.includes(current.version)) {
            return false;
        }
        if (gate.appliesToVersionIds?.length && (!current.versionId || !gate.appliesToVersionIds.includes(current.versionId))) {
            return false;
        }
        return true;
    }
    isReleaseGateTargetAlreadyActive(gate, current) {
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
    async executePreloadGate(gate) {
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
    async executeActivateGate(gate, allowDownload) {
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
    async executeRollbackGate(gate) {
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
    async executeRollbackToEmbeddedGate(gate) {
        const rollbackResult = await this.rollbackToEmbedded();
        return this.createReleaseGateResult(gate, "rolled_back", "Hot update has been rolled back to embedded resources.", {
            rollbackResult
        });
    }
    async findReleaseGateVersion(gate, statuses) {
        const versions = await this._versionStore.listVersions();
        const candidates = versions
            .filter((version) => statuses.includes(version.status))
            .filter((version) => version.health !== "broken" && version.status !== "broken")
            .sort((left, right) => right.createdAt - left.createdAt);
        if (gate.targetVersionId) {
            return candidates.find((version) => version.versionId === gate.targetVersionId) ?? null;
        }
        if (gate.targetVersion) {
            return candidates.find((version) => version.version === gate.targetVersion || version.versionId === gate.targetVersion) ?? null;
        }
        return candidates[0] ?? null;
    }
    checkResultMatchesGate(checkResult, gate) {
        const candidates = new Set();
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
    createReleaseGateResult(gate, action, message, values = {}) {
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
    async requireUpdateCheck() {
        const checkResult = this._lastCheckResult ?? await this.checkForUpdate();
        if (!checkResult.supported) {
            throw new FlFrameworkException("Hot update is unsupported in current runtime.");
        }
        if (!checkResult.hasUpdate) {
            throw new FlFrameworkException("No hot update is available.");
        }
        return checkResult;
    }
    async requireVersion(versionId) {
        if (!versionId) {
            throw new FlFrameworkException("Hot update versionId is invalid.");
        }
        const version = await this._versionStore.getVersion(versionId);
        if (!version) {
            throw new FlFrameworkException(`Hot update version does not exist: ${versionId}`);
        }
        return version;
    }
    createVersionInfo(result, status, health) {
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
    resolveDownloadVersionId(checkResult) {
        return this.sanitizeVersionId(checkResult.remoteVersionId
            ?? checkResult.manifest?.versionId
            ?? checkResult.manifest?.manifestHash
            ?? checkResult.remoteVersion
            ?? "candidate");
    }
    sanitizeVersionId(value) {
        const sanitized = value.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
        return sanitized || "candidate";
    }
    async invokeRestart() {
        if (!this._restart) {
            return;
        }
        await this._restart();
    }
    setStatus(status) {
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
    emitProgress(progress) {
        const sampled = this._speedTracker.sample(progress.downloadedBytes, progress.totalBytes, this._now(), progress.isResuming);
        const resolvedSpeed = sampled.bytesPerSecond > 0 ? sampled.bytesPerSecond : progress.speedBytesPerSecond;
        const resolvedEta = sampled.etaSeconds !== null ? sampled.etaSeconds : progress.estimatedRemainingSeconds;
        const enriched = {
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
    handleFailure(status, error) {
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
    traceProgress(progress) {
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
    traceTimeline(name, data, severity = "info") {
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
    formatError(error) {
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }
}

const ACTIVE_FILE_NAME = "active.json";
const HISTORY_FILE_NAME = "history.json";
const SLOTS_DIR_NAME = "slots";
const SLOT_STATE_FILE_NAME = "state.json";
const DOWNLOAD_STATE_FILE_NAME = "download-state.json";
const SLOT_MANIFEST_FILE_NAME = "project.manifest.json";
const DEFAULT_CHECKPOINT_FILES = 16;
const DEFAULT_CHECKPOINT_MS = 500;
const MD5_SHIFTS = /*#__PURE__*/ new Uint8Array([
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]);
const MD5_CONSTANTS = /*#__PURE__*/ (() => {
    const table = new Uint32Array(64);
    for (let i = 0; i < 64; i++) {
        table[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
    }
    return table;
})();
const MD5_WORDS = /*#__PURE__*/ new Uint32Array(16);
/**
 * 计算字节数组的纯 JS MD5 十六进制摘要（零外部依赖、预计算常量表）。
 * @param bytes 待计算摘要的字节视图。
 * @returns 32 位小写十六进制 MD5 字符串。
 */
function computeHotUpdateMd5Hex(bytes) {
    const bitLenLo = (bytes.byteLength << 3) >>> 0;
    const bitLenHi = (bytes.byteLength >>> 29) >>> 0;
    const paddedLength = (((bytes.byteLength + 8) >>> 6) + 1) << 6;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.byteLength] = 0x80;
    const lenOffset = paddedLength - 8;
    padded[lenOffset] = bitLenLo & 0xff;
    padded[lenOffset + 1] = (bitLenLo >>> 8) & 0xff;
    padded[lenOffset + 2] = (bitLenLo >>> 16) & 0xff;
    padded[lenOffset + 3] = (bitLenLo >>> 24) & 0xff;
    padded[lenOffset + 4] = bitLenHi & 0xff;
    padded[lenOffset + 5] = (bitLenHi >>> 8) & 0xff;
    padded[lenOffset + 6] = (bitLenHi >>> 16) & 0xff;
    padded[lenOffset + 7] = (bitLenHi >>> 24) & 0xff;
    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;
    for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let j = 0; j < 16; j++) {
            const p = offset + (j << 2);
            MD5_WORDS[j] = (padded[p]
                | (padded[p + 1] << 8)
                | (padded[p + 2] << 16)
                | (padded[p + 3] << 24)) >>> 0;
        }
        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;
        for (let i = 0; i < 64; i++) {
            let f;
            let g;
            if (i < 16) {
                f = (b & c) | (~b & d);
                g = i;
            }
            else if (i < 32) {
                f = (d & b) | (~d & c);
                g = (5 * i + 1) & 15;
            }
            else if (i < 48) {
                f = b ^ c ^ d;
                g = (3 * i + 5) & 15;
            }
            else {
                f = c ^ (b | ~d);
                g = (7 * i) & 15;
            }
            const sum = (a + f + MD5_CONSTANTS[i] + MD5_WORDS[g]) >>> 0;
            const shift = MD5_SHIFTS[i];
            const rotated = ((sum << shift) | (sum >>> (32 - shift))) >>> 0;
            a = d;
            d = c;
            c = b;
            b = (b + rotated) >>> 0;
        }
        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }
    return `${wordToHexLe(a0)}${wordToHexLe(b0)}${wordToHexLe(c0)}${wordToHexLe(d0)}`;
}
function wordToHexLe(word) {
    let hex = "";
    for (let i = 0; i < 4; i++) {
        const byte = (word >>> (i * 8)) & 0xff;
        hex += byte < 16 ? `0${byte.toString(16)}` : byte.toString(16);
    }
    return hex;
}
/**
 * 规范化热更新正斜杠路径（保留 `user://`、`res://` 等协议头与盘符）。
 * @param input 原始路径。
 * @returns 规范化后的路径。
 */
function normalizeHotUpdatePath(input) {
    const trimmed = input.trim().replace(/\\/g, "/");
    const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(trimmed);
    if (protoMatch) {
        const prefix = protoMatch[1];
        const rest = protoMatch[2].replace(/\/+/g, "/").replace(/\/+$/, "");
        return `${prefix}${rest}`;
    }
    const isLeadingSlash = trimmed.startsWith("/");
    const cleaned = trimmed.replace(/\/+/g, "/").replace(/\/+$/, "");
    return cleaned || (isLeadingSlash ? "/" : ".");
}
/**
 * 拼接热更新路径片段。
 * @param segments 路径片段列表。
 * @returns 拼接后的规范化路径。
 */
function joinHotUpdatePath(...segments) {
    const filtered = segments.filter((seg) => seg && seg.trim().length > 0);
    if (filtered.length === 0) {
        return ".";
    }
    let combined = filtered[0].trim().replace(/\\/g, "/");
    for (let i = 1; i < filtered.length; i++) {
        const right = filtered[i].trim().replace(/\\/g, "/").replace(/^\/+/, "");
        if (!right) {
            continue;
        }
        if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/$/.test(combined)) {
            combined = `${combined}${right}`;
        }
        else {
            combined = `${combined.replace(/\/+$/, "")}/${right}`;
        }
    }
    return normalizeHotUpdatePath(combined);
}
function sanitizeSlotSegment(segment) {
    return segment.trim().replace(/[^a-zA-Z0-9._-]+/g, "_") || "default";
}
function dirnameHotUpdatePath(filePath) {
    const normalized = normalizeHotUpdatePath(filePath);
    const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(normalized);
    if (protoMatch) {
        const prefix = protoMatch[1];
        const rest = protoMatch[2];
        const idx = rest.lastIndexOf("/");
        return idx <= 0 ? prefix.replace(/\/+$/, "://").slice(0, prefix.length) : `${prefix}${rest.slice(0, idx)}`;
    }
    const idx = normalized.lastIndexOf("/");
    if (idx < 0) {
        return ".";
    }
    if (idx === 0) {
        return "/";
    }
    return normalized.slice(0, idx);
}
/**
 * 纯内存热更新虚拟文件系统（供无头测试、编辑器预览及沙盒环境开箱使用）。
 */
class InMemoryHotUpdateFileSystem {
    _writableRoot;
    _files = new Map();
    _dirs = new Set();
    /**
     * 创建纯内存热更新文件系统。
     * @param writableRoot 模拟可写根路径（默认 `"mem://writable"`）。
     */
    constructor(writableRoot = "mem://writable") {
        this._writableRoot = normalizeHotUpdatePath(writableRoot);
        this._dirs.add(this._writableRoot);
    }
    /**
     * 获取模拟可写根目录。
     * @returns 根目录路径。
     */
    getWritableRoot() {
        return this._writableRoot;
    }
    /**
     * 判断内存文件是否存在。
     * @param filePath 文件路径。
     * @returns 存在时返回 `true`。
     */
    fileExists(filePath) {
        return this._files.has(normalizeHotUpdatePath(filePath));
    }
    /**
     * 判断内存目录是否存在。
     * @param dirPath 目录路径。
     * @returns 存在时返回 `true`。
     */
    directoryExists(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        if (this._dirs.has(norm)) {
            return true;
        }
        const prefix = `${norm}/`;
        for (const f of this._files.keys()) {
            if (f.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }
    /**
     * 递归创建内存目录。
     * @param dirPath 目录路径。
     * @returns 始终返回 `true`。
     */
    ensureDirectory(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(norm);
        if (protoMatch) {
            const prefix = protoMatch[1];
            const parts = protoMatch[2].split("/").filter(Boolean);
            let cur = prefix.replace(/\/+$/, "") + "//";
            if (!cur.endsWith("://")) {
                cur = prefix;
            }
            let acc = "";
            for (const part of parts) {
                acc = acc ? `${acc}/${part}` : part;
                this._dirs.add(`${prefix}${acc}`);
            }
            return true;
        }
        const isAbs = norm.startsWith("/");
        const parts = norm.split("/").filter(Boolean);
        let acc = isAbs ? "" : "";
        for (let i = 0; i < parts.length; i++) {
            acc = i === 0 ? (isAbs ? `/${parts[0]}` : parts[0]) : `${acc}/${parts[i]}`;
            this._dirs.add(acc);
        }
        return true;
    }
    /**
     * 读取 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @returns 文本字符串或 `null`。
     */
    readText(filePath) {
        const bytes = this._files.get(normalizeHotUpdatePath(filePath));
        return bytes ? decodeUtf8(bytes) : null;
    }
    /**
     * 写入 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @param content 文本内容。
     * @returns 写入成功返回 `true`。
     */
    writeText(filePath, content) {
        return this.writeBytes(filePath, encodeUtf8(content));
    }
    /**
     * 读取文件字节拷贝。
     * @param filePath 文件路径。
     * @returns 字节数组或 `null`。
     */
    readBytes(filePath) {
        const bytes = this._files.get(normalizeHotUpdatePath(filePath));
        return bytes ? new Uint8Array(bytes) : null;
    }
    /**
     * 写入文件字节拷贝。
     * @param filePath 文件路径。
     * @param data 字节视图。
     * @returns 始终返回 `true`。
     */
    writeBytes(filePath, data) {
        const norm = normalizeHotUpdatePath(filePath);
        this.ensureDirectory(dirnameHotUpdatePath(norm));
        this._files.set(norm, new Uint8Array(data));
        return true;
    }
    /**
     * 删除单个内存文件。
     * @param filePath 文件路径。
     * @returns 始终返回 `true`。
     */
    removeFile(filePath) {
        this._files.delete(normalizeHotUpdatePath(filePath));
        return true;
    }
    /**
     * 递归删除目录及其下所有文件与子目录。
     * @param dirPath 目录路径。
     * @returns 始终返回 `true`。
     */
    removeDirectory(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        const prefix = `${norm}/`;
        this._dirs.delete(norm);
        for (const d of Array.from(this._dirs)) {
            if (d.startsWith(prefix)) {
                this._dirs.delete(d);
            }
        }
        for (const f of Array.from(this._files.keys())) {
            if (f === norm || f.startsWith(prefix)) {
                this._files.delete(f);
            }
        }
        return true;
    }
    /**
     * 原子重命名内存目录或文件。
     * @param fromPath 原路径。
     * @param toPath 目标路径。
     * @returns 成功时返回 `true`。
     */
    rename(fromPath, toPath) {
        const fromNorm = normalizeHotUpdatePath(fromPath);
        const toNorm = normalizeHotUpdatePath(toPath);
        if (fromNorm === toNorm) {
            return true;
        }
        if (this._files.has(fromNorm)) {
            const data = this._files.get(fromNorm);
            this._files.delete(fromNorm);
            this.ensureDirectory(dirnameHotUpdatePath(toNorm));
            this._files.set(toNorm, data);
            return true;
        }
        if (!this.directoryExists(fromNorm)) {
            return false;
        }
        this.removeDirectory(toNorm);
        this.ensureDirectory(toNorm);
        const prefix = `${fromNorm}/`;
        for (const d of Array.from(this._dirs)) {
            if (d.startsWith(prefix)) {
                this._dirs.delete(d);
                this._dirs.add(`${toNorm}/${d.slice(prefix.length)}`);
            }
        }
        for (const [f, bytes] of Array.from(this._files.entries())) {
            if (f.startsWith(prefix)) {
                this._files.delete(f);
                this._files.set(`${toNorm}/${f.slice(prefix.length)}`, bytes);
            }
        }
        this._dirs.delete(fromNorm);
        return true;
    }
    /**
     * 列出指定路径的直接子目录名称。
     * @param dirPath 目录路径。
     * @returns 子目录名称列表。
     */
    listSubdirectories(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        const prefix = `${norm}/`;
        const names = new Set();
        for (const d of this._dirs) {
            if (d.startsWith(prefix)) {
                const rest = d.slice(prefix.length);
                const seg = rest.split("/")[0];
                if (seg) {
                    names.add(seg);
                }
            }
        }
        for (const f of this._files.keys()) {
            if (f.startsWith(prefix)) {
                const rest = f.slice(prefix.length);
                const slashIdx = rest.indexOf("/");
                if (slashIdx > 0) {
                    names.add(rest.slice(0, slashIdx));
                }
            }
        }
        return Array.from(names);
    }
}
/**
 * 基于宿主 `globalThis.fetch` 的默认热更新 HTTP 下载器（零全局 DOM 类型污染）。
 */
class FetchHotUpdateDownloader {
    _fetchFn;
    /**
     * 创建下载器实例。
     * @param customFetch 可选显式注入的 `fetch` 实现。
     */
    constructor(customFetch) {
        const hostFetch = customFetch ?? globalThis.fetch;
        this._fetchFn = typeof hostFetch === "function" ? hostFetch.bind(globalThis) : null;
    }
    /**
     * 下载指定热更新 URL。
     * @param request 下载请求。
     * @returns HTTP 响应数据。
     */
    async download(request) {
        if (!this._fetchFn) {
            throw new FlFrameworkException("[HotUpdate] Host environment does not provide global fetch; supply a custom downloader in options.");
        }
        const AbortCtrl = globalThis.AbortController;
        const controller = AbortCtrl ? new AbortCtrl() : null;
        const timer = controller && request.timeoutMs > 0
            ? setTimeout(() => controller.abort(), request.timeoutMs)
            : null;
        try {
            const response = await this._fetchFn(request.url, controller ? { method: "GET", signal: controller.signal } : { method: "GET" });
            if (request.responseType === "text") {
                const text = await response.text();
                request.onProgress?.(utf8Len(text), utf8Len(text));
                return { status: response.status, text };
            }
            const buffer = await response.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            request.onProgress?.(bytes.byteLength, bytes.byteLength);
            return { status: response.status, bytes };
        }
        finally {
            if (timer !== null) {
                clearTimeout(timer);
            }
        }
    }
}
function utf8Len(text) {
    return encodeUtf8(text).byteLength;
}
/**
 * 跨引擎虚拟文件热更新版本槽存储实现（统一管理 `active.json`、`history.json` 与 `slots/<versionId>`）。
 */
class VirtualFileHotUpdateVersionStore {
    _fs;
    _rootPath;
    /**
     * 创建版本槽存储实例。
     * @param options 存储配置。
     */
    constructor(options) {
        if (!options.appId?.trim()) {
            throw new FlFrameworkException("[HotUpdate] appId is required.");
        }
        if (!options.channel?.trim()) {
            throw new FlFrameworkException("[HotUpdate] channel is required.");
        }
        this._fs = options.fs;
        this._rootPath = normalizeHotUpdatePath(options.storageRoot
            ?? joinHotUpdatePath(this._fs.getWritableRoot(), "fl-framework-hot-update", sanitizeSlotSegment(options.appId), sanitizeSlotSegment(options.channel)));
        this._fs.ensureDirectory(this._rootPath);
        this._fs.ensureDirectory(this.slotsRootPath);
    }
    /**
     * 获取虚拟文件系统实例。
     * @returns 文件系统适配器。
     */
    get fs() {
        return this._fs;
    }
    /**
     * 热更新存储根目录。
     * @returns 根目录路径。
     */
    get rootPath() {
        return this._rootPath;
    }
    /**
     * 版本槽父目录路径。
     * @returns `slots` 目录路径。
     */
    get slotsRootPath() {
        return joinHotUpdatePath(this._rootPath, SLOTS_DIR_NAME);
    }
    /**
     * 当前激活状态文件路径。
     * @returns `active.json` 路径。
     */
    get activeStatePath() {
        return joinHotUpdatePath(this._rootPath, ACTIVE_FILE_NAME);
    }
    /**
     * 版本历史索引文件路径。
     * @returns `history.json` 路径。
     */
    get historyPath() {
        return joinHotUpdatePath(this._rootPath, HISTORY_FILE_NAME);
    }
    /**
     * 解析指定版本槽根目录。
     * @param versionId 版本槽编号。
     * @returns 版本槽目录路径。
     */
    resolveSlotRoot(versionId) {
        return joinHotUpdatePath(this.slotsRootPath, sanitizeSlotSegment(versionId));
    }
    /**
     * 解析指定版本槽元数据文件路径。
     * @param versionId 版本槽编号。
     * @returns `state.json` 路径。
     */
    resolveSlotStatePath(versionId) {
        return joinHotUpdatePath(this.resolveSlotRoot(versionId), SLOT_STATE_FILE_NAME);
    }
    /**
     * 解析指定版本槽本地 manifest 路径。
     * @param versionId 版本槽编号。
     * @returns `project.manifest.json` 路径。
     */
    resolveSlotManifestPath(versionId) {
        return joinHotUpdatePath(this.resolveSlotRoot(versionId), SLOT_MANIFEST_FILE_NAME);
    }
    /**
     * 读取当前激活状态（异步接口）。
     * @returns 激活状态或 `null`。
     */
    async getActiveState() {
        return this.readActiveStateSync();
    }
    /**
     * 写入当前激活状态（异步接口）。
     * @param state 激活状态。
     */
    async writeActiveState(state) {
        this.writeActiveStateSync(state);
    }
    /**
     * 清空当前激活状态（异步接口）。
     */
    async clearActiveState() {
        this.clearActiveStateSync();
    }
    /**
     * 列出全部已保存版本槽（异步接口）。
     * @returns 按创建时间升序排列的版本槽列表。
     */
    async listVersions() {
        return this.listVersionsSync();
    }
    /**
     * 获取单个版本槽信息（异步接口）。
     * @param versionId 版本槽编号。
     * @returns 版本槽信息或 `null`。
     */
    async getVersion(versionId) {
        return this.readVersionSync(versionId);
    }
    /**
     * 保存版本槽信息（异步接口）。
     * @param version 版本槽信息。
     */
    async saveVersion(version) {
        this.writeVersionSync(version);
    }
    /**
     * 删除指定版本槽目录及索引（异步接口）。
     * @param versionId 版本槽编号。
     * @returns 删除成功返回 `true`。
     */
    async deleteVersion(versionId) {
        const slotRoot = this.resolveSlotRoot(versionId);
        if (!this._fs.directoryExists(slotRoot)) {
            return false;
        }
        const ok = this._fs.removeDirectory(slotRoot);
        if (ok) {
            this.removeVersionFromHistory(versionId);
        }
        return ok;
    }
    /**
     * 同步读取当前激活状态（供启动前 `applyBoot` 同步挂载资源包使用）。
     * @returns 激活状态或 `null`。
     */
    readActiveStateSync() {
        return this.readJson(this.activeStatePath);
    }
    /**
     * 同步写入当前激活状态。
     * @param state 激活状态。
     */
    writeActiveStateSync(state) {
        this.writeJson(this.activeStatePath, state);
    }
    /**
     * 同步清除当前激活状态文件。
     */
    clearActiveStateSync() {
        if (this._fs.fileExists(this.activeStatePath)) {
            this._fs.removeFile(this.activeStatePath);
        }
    }
    /**
     * 同步读取指定版本槽信息。
     * @param versionId 版本槽编号。
     * @returns 版本槽信息或 `null`。
     */
    readVersionSync(versionId) {
        if (!versionId) {
            return null;
        }
        return this.readJson(this.resolveSlotStatePath(versionId));
    }
    /**
     * 同步保存版本槽信息并更新历史列表。
     * @param version 版本槽信息。
     */
    writeVersionSync(version) {
        this._fs.ensureDirectory(this.resolveSlotRoot(version.versionId));
        this.writeJson(this.resolveSlotStatePath(version.versionId), version);
        this.addVersionToHistory(version.versionId);
    }
    /**
     * 同步列出所有已记录版本槽。
     * @returns 按创建时间升序排列的版本槽数组。
     */
    listVersionsSync() {
        const ids = new Set(this.readHistoryIds());
        if (this._fs.listSubdirectories) {
            for (const sub of this._fs.listSubdirectories(this.slotsRootPath)) {
                if (!sub.endsWith("_temp")) {
                    ids.add(sub);
                }
            }
        }
        const active = this.readActiveStateSync();
        if (active?.activeVersionId) {
            ids.add(active.activeVersionId);
        }
        if (active?.previousVersionId) {
            ids.add(active.previousVersionId);
        }
        const versions = [];
        for (const id of ids) {
            const info = this.readVersionSync(id);
            if (info) {
                versions.push(info);
            }
        }
        return versions.sort((a, b) => a.createdAt - b.createdAt);
    }
    readHistoryIds() {
        const history = this.readJson(this.historyPath);
        return Array.isArray(history?.versionIds) ? history.versionIds : [];
    }
    addVersionToHistory(versionId) {
        const current = new Set(this.readHistoryIds());
        current.add(versionId);
        this.writeJson(this.historyPath, {
            versionIds: Array.from(current),
            updatedAt: Date.now()
        });
    }
    removeVersionFromHistory(versionId) {
        const next = this.readHistoryIds().filter((id) => id !== versionId);
        this.writeJson(this.historyPath, {
            versionIds: next,
            updatedAt: Date.now()
        });
    }
    readJson(filePath) {
        if (!this._fs.fileExists(filePath)) {
            return null;
        }
        const raw = this._fs.readText(filePath);
        if (!raw) {
            return null;
        }
        try {
            return JSON.parse(raw);
        }
        catch {
            return null;
        }
    }
    writeJson(filePath, data) {
        this._fs.ensureDirectory(dirnameHotUpdatePath(filePath));
        const ok = this._fs.writeText(filePath, JSON.stringify(data));
        if (!ok) {
            throw new FlFrameworkException(`[HotUpdate] Failed to write JSON file: ${filePath}`);
        }
    }
}
/**
 * 同步执行启动期热更新版本健康门控、自动坏包回滚并触发宿主路径挂载。
 * @param store 版本槽存储实例。
 * @param options 启动门控选项。
 * @param applyPaths 宿主引擎挂载搜索路径或资源包的回调。
 * @returns 启动挂载结果。
 */
function applyHotUpdateBootState(store, options, applyPaths) {
    const activeState = store.readActiveStateSync();
    if (!activeState?.activeVersionId || activeState.searchPaths.length === 0) {
        return {
            applied: false,
            activeVersionId: null,
            searchPaths: [],
            rolledBack: false,
            reason: "no_active_version"
        };
    }
    const rollbackOutcome = evaluateBootRollback(store, activeState, options);
    const targetState = rollbackOutcome.state;
    if (!targetState?.activeVersionId || targetState.searchPaths.length === 0) {
        return {
            applied: false,
            activeVersionId: null,
            searchPaths: [],
            rolledBack: rollbackOutcome.rolledBack,
            reason: rollbackOutcome.rolledBack ? "rolled_back_to_embedded" : "empty_search_paths"
        };
    }
    const versionInfo = store.readVersionSync(targetState.activeVersionId);
    const slotRoot = store.resolveSlotRoot(targetState.activeVersionId);
    const resolvedPaths = targetState.searchPaths.length > 0 ? targetState.searchPaths : [slotRoot];
    applyPaths(targetState.activeVersionId, resolvedPaths, versionInfo);
    return {
        applied: true,
        activeVersionId: targetState.activeVersionId,
        searchPaths: resolvedPaths,
        rolledBack: rollbackOutcome.rolledBack
    };
}
function evaluateBootRollback(store, activeState, options) {
    if (options.allowAutoRollback === false || !activeState.requiresHealthCheck) {
        return { rolledBack: false, state: activeState };
    }
    const maxPending = options.maxPendingHealthBoots ?? 2;
    if (activeState.pendingHealthBoots < maxPending) {
        const incremented = {
            ...activeState,
            pendingHealthBoots: activeState.pendingHealthBoots + 1
        };
        store.writeActiveStateSync(incremented);
        return { rolledBack: false, state: incremented };
    }
    markSlotBroken(store, activeState.activeVersionId);
    if (!activeState.previousVersionId) {
        store.clearActiveStateSync();
        return { rolledBack: true, state: null };
    }
    const prevVersion = store.readVersionSync(activeState.previousVersionId);
    if (!prevVersion || prevVersion.health === "broken" || prevVersion.status === "broken") {
        store.clearActiveStateSync();
        return { rolledBack: true, state: null };
    }
    const olderFallback = store.listVersionsSync()
        .filter((v) => v.versionId !== prevVersion.versionId
        && v.versionId !== activeState.activeVersionId
        && v.health !== "broken"
        && v.status !== "broken"
        && v.createdAt <= prevVersion.createdAt)
        .sort((a, b) => b.createdAt - a.createdAt)[0]?.versionId ?? null;
    const now = Date.now();
    const restoredPaths = prevVersion.searchPaths.length > 0
        ? prevVersion.searchPaths
        : [store.resolveSlotRoot(prevVersion.versionId)];
    const restoredState = {
        activeVersionId: prevVersion.versionId,
        previousVersionId: olderFallback,
        activatedAt: now,
        requiresHealthCheck: true,
        pendingHealthBoots: 0,
        searchPaths: restoredPaths
    };
    store.writeActiveStateSync(restoredState);
    store.writeVersionSync({
        ...prevVersion,
        status: "active",
        health: "pending",
        activatedAt: now,
        lastUsedAt: now
    });
    FLLogger.warn(`[framework][hot-update] Auto rolled back broken version "${activeState.activeVersionId}" -> "${prevVersion.versionId}".`);
    return { rolledBack: true, state: restoredState };
}
function markSlotBroken(store, versionId) {
    if (!versionId) {
        return;
    }
    const existing = store.readVersionSync(versionId);
    if (!existing) {
        return;
    }
    store.writeVersionSync({
        ...existing,
        status: "broken",
        health: "broken"
    });
}
/**
 * 跨引擎清单差分、MD5 强校验与节流断点续传热更后端（供 Godot、Unity 与通用文件宿主共用）。
 */
class ManifestFileHotUpdateBackend {
    _store;
    _remoteManifestUrl;
    _remoteVersionUrl;
    _remotePackageUrl;
    _embeddedVersion;
    _embeddedManifest;
    _downloader;
    _timeoutMs;
    _maxRetries;
    _checkpointFiles;
    _checkpointMs;
    _onApplyVersion;
    _onRollbackToEmbedded;
    _lastPlan = null;
    /**
     * 创建通用清单文件热更新后端。
     * @param options 后端配置。
     */
    constructor(options) {
        if (!options.remoteManifestUrl?.trim()) {
            throw new FlFrameworkException("[HotUpdate] remoteManifestUrl is required.");
        }
        this._store = options.versionStore;
        this._remoteManifestUrl = options.remoteManifestUrl.trim();
        this._remoteVersionUrl = options.remoteVersionUrl?.trim() || null;
        this._remotePackageUrl = options.remotePackageUrl?.trim() || null;
        this._embeddedVersion = options.embeddedVersion ?? "1.0.0";
        this._embeddedManifest = parseOptionalManifest(options.embeddedManifest);
        this._downloader = options.downloader ?? new FetchHotUpdateDownloader();
        this._timeoutMs = options.requestTimeoutMs ?? 15_000;
        this._maxRetries = Math.max(0, options.maxAssetRetries ?? 2);
        this._checkpointFiles = Math.max(1, options.checkpointIntervalFiles ?? DEFAULT_CHECKPOINT_FILES);
        this._checkpointMs = Math.max(0, options.checkpointIntervalMs ?? DEFAULT_CHECKPOINT_MS);
        this._onApplyVersion = options.onApplyVersion;
        this._onRollbackToEmbedded = options.onRollbackToEmbedded;
    }
    /**
     * 检查远端清单并计算与当前本地版本的差分更新计划。
     * @param request 检查请求。
     * @returns 热更新检查结果。
     */
    async checkForUpdate(request) {
        const localBaseline = this.resolveLocalBaseline(request.localVersion);
        if (this._remoteVersionUrl) {
            const versionManifestRaw = await this.fetchText(this._remoteVersionUrl);
            const versionManifest = parseManifestJson(versionManifestRaw, this._remoteVersionUrl);
            const nativeForceUpdate = isNativeUpgradeRequired(request.nativeVersion, versionManifest);
            if (!nativeForceUpdate && compareSemanticVersions(versionManifest.version, localBaseline.version) <= 0) {
                return {
                    supported: true,
                    hasUpdate: false,
                    localVersion: localBaseline.version,
                    remoteVersion: versionManifest.version,
                    remoteVersionId: versionManifest.versionId ?? `v_${sanitizeSlotSegment(versionManifest.version)}`,
                    totalFiles: 0,
                    totalBytes: 0,
                    forceUpdate: false,
                    preloadAllowed: versionManifest.preloadAllowed !== false,
                    manifest: toManifestInfo(versionManifest, computeHotUpdateMd5Hex(encodeUtf8(versionManifestRaw)), 0, 0),
                    releaseGate: versionManifest.releaseGate
                };
            }
        }
        const remoteManifestRaw = await this.fetchText(this._remoteManifestUrl);
        const remoteManifest = parseManifestJson(remoteManifestRaw, this._remoteManifestUrl);
        const manifestHash = computeHotUpdateMd5Hex(encodeUtf8(remoteManifestRaw));
        const forceUpdate = Boolean(remoteManifest.forceUpdate) || isNativeUpgradeRequired(request.nativeVersion, remoteManifest);
        const versionComparison = compareSemanticVersions(remoteManifest.version, localBaseline.version);
        const remoteVersionId = remoteManifest.versionId ?? `v_${sanitizeSlotSegment(remoteManifest.version)}`;
        if (forceUpdate && isNativeUpgradeRequired(request.nativeVersion, remoteManifest)) {
            return {
                supported: true,
                hasUpdate: true,
                localVersion: localBaseline.version,
                remoteVersion: remoteManifest.version,
                remoteVersionId,
                totalFiles: 0,
                totalBytes: 0,
                forceUpdate: true,
                preloadAllowed: false,
                manifest: toManifestInfo(remoteManifest, manifestHash, 0, 0),
                releaseGate: remoteManifest.releaseGate
            };
        }
        const plan = this.buildDifferentialPlan(remoteManifest, remoteManifestRaw, manifestHash, localBaseline);
        this._lastPlan = plan;
        const hasDiff = versionComparison > 0 || (versionComparison === 0 && plan.downloadAssets.length > 0 && manifestHash !== localBaseline.manifestHash);
        const totalFiles = hasDiff ? plan.downloadAssets.length : 0;
        let totalBytes = 0;
        if (hasDiff) {
            for (let i = 0; i < plan.downloadAssets.length; i++) {
                totalBytes += plan.downloadAssets[i].size;
            }
        }
        return {
            supported: true,
            hasUpdate: hasDiff,
            localVersion: localBaseline.version,
            remoteVersion: remoteManifest.version,
            remoteVersionId,
            totalFiles,
            totalBytes,
            forceUpdate,
            preloadAllowed: remoteManifest.preloadAllowed !== false,
            manifest: toManifestInfo(remoteManifest, manifestHash, totalFiles, totalBytes),
            releaseGate: remoteManifest.releaseGate
        };
    }
    /**
     * 执行差分下载、断点续传、MD5 强校验与临时槽原子提交。
     * @param request 下载请求。
     * @param reportProgress 进度上报回调。
     * @returns 下载结果。
     */
    async downloadUpdate(request, reportProgress) {
        let plan = this._lastPlan;
        if (!plan || (request.checkResult?.remoteVersion && plan.remoteManifest.version !== request.checkResult.remoteVersion)) {
            const remoteManifestRaw = await this.fetchText(this._remoteManifestUrl);
            const remoteManifest = parseManifestJson(remoteManifestRaw, this._remoteManifestUrl);
            const manifestHash = computeHotUpdateMd5Hex(encodeUtf8(remoteManifestRaw));
            const baseline = this.resolveLocalBaseline(request.checkResult?.localVersion);
            plan = this.buildDifferentialPlan(remoteManifest, remoteManifestRaw, manifestHash, baseline);
            this._lastPlan = plan;
        }
        const fs = this._store.fs;
        const formalSlotRoot = this._store.resolveSlotRoot(request.versionId);
        const tempSlotRoot = `${formalSlotRoot}_temp`;
        fs.ensureDirectory(tempSlotRoot);
        const checkpointPath = joinHotUpdatePath(tempSlotRoot, DOWNLOAD_STATE_FILE_NAME);
        const existingCheckpoint = this.readCheckpoint(checkpointPath, plan.remoteManifest.version, plan.manifestHash);
        const completedMap = existingCheckpoint ? { ...existingCheckpoint.completedAssets } : {};
        const resumed = Boolean(existingCheckpoint && Object.keys(completedMap).length > 0);
        // 1. 先复用上一本地版本槽中未发生变更的已校验文件，避免重复网络拉取
        for (let i = 0; i < plan.allAssets.length; i++) {
            const entry = plan.allAssets[i];
            if (!entry.reuseFromPath) {
                continue;
            }
            const targetPath = joinHotUpdatePath(tempSlotRoot, entry.relativePath);
            if (completedMap[entry.key] === entry.md5 && fs.fileExists(targetPath)) {
                continue;
            }
            const reusedBytes = fs.readBytes(entry.reuseFromPath);
            if (reusedBytes && verifyBytesIntegrity(reusedBytes, entry.md5, entry.size)) {
                fs.writeBytes(targetPath, reusedBytes);
                completedMap[entry.key] = entry.md5;
            }
        }
        const totalFiles = plan.downloadAssets.length;
        let totalBytes = 0;
        for (let i = 0; i < totalFiles; i++) {
            totalBytes += plan.downloadAssets[i].size;
        }
        let downloadedFiles = 0;
        let downloadedBytes = 0;
        const startTimeMs = Date.now();
        let dirtySinceFlush = 0;
        let lastFlushTimeMs = startTimeMs;
        const flushCheckpoint = (force) => {
            if (!force && dirtySinceFlush < this._checkpointFiles && Date.now() - lastFlushTimeMs < this._checkpointMs) {
                return;
            }
            if (dirtySinceFlush === 0 && !force) {
                return;
            }
            const data = {
                version: plan.remoteManifest.version,
                manifestHash: plan.manifestHash,
                completedAssets: completedMap,
                updatedAt: Date.now()
            };
            fs.writeText(checkpointPath, JSON.stringify(data));
            dirtySinceFlush = 0;
            lastFlushTimeMs = Date.now();
        };
        const failedAssets = [];
        const speedTracker = new HotUpdateSpeedTracker();
        speedTracker.reset(startTimeMs);
        try {
            for (let i = 0; i < totalFiles; i++) {
                const asset = plan.downloadAssets[i];
                const targetPath = joinHotUpdatePath(tempSlotRoot, asset.relativePath);
                // 断点续传：若上次临时槽已落盘且 MD5 吻合则直接跳过下载
                if (completedMap[asset.key] === asset.md5 && fs.fileExists(targetPath)) {
                    const cachedBytes = fs.readBytes(targetPath);
                    if (cachedBytes && verifyBytesIntegrity(cachedBytes, asset.md5, asset.size)) {
                        downloadedFiles++;
                        downloadedBytes += asset.size || cachedBytes.byteLength;
                        const speedSnap = speedTracker.recordResumedBaseline(downloadedBytes, totalBytes, Date.now());
                        reportProgress(buildProgressSnapshot("download_assets", downloadedFiles, totalFiles, downloadedBytes, totalBytes, asset.key, speedSnap, true, 0));
                        continue;
                    }
                }
                const assetUrl = joinUrl(plan.packageBaseUrl, asset.relativePath);
                let attempt = 0;
                let succeeded = false;
                while (attempt <= this._maxRetries && !succeeded) {
                    const phase = attempt === 0 ? "download_assets" : "retry_failed_assets";
                    try {
                        const response = await this._downloader.download({
                            url: assetUrl,
                            responseType: "bytes",
                            timeoutMs: this._timeoutMs
                        });
                        if (response.status < 200 || response.status >= 300 || !response.bytes) {
                            throw new FlFrameworkException(`HTTP ${response.status} for ${assetUrl}`);
                        }
                        if (!verifyBytesIntegrity(response.bytes, asset.md5, asset.size)) {
                            throw new FlFrameworkException(`MD5/size verification failed for "${asset.relativePath}"`);
                        }
                        if (!fs.writeBytes(targetPath, response.bytes)) {
                            throw new FlFrameworkException(`Failed to write "${targetPath}"`);
                        }
                        completedMap[asset.key] = asset.md5;
                        dirtySinceFlush++;
                        downloadedFiles++;
                        downloadedBytes += asset.size || response.bytes.byteLength;
                        flushCheckpoint(false);
                        const speedSnap = speedTracker.sample(downloadedBytes, totalBytes, Date.now(), false);
                        reportProgress(buildProgressSnapshot(phase, downloadedFiles, totalFiles, downloadedBytes, totalBytes, asset.key, speedSnap, resumed, attempt));
                        succeeded = true;
                    }
                    catch (err) {
                        attempt++;
                        if (attempt > this._maxRetries) {
                            failedAssets.push(asset.key);
                            FLLogger.warn(`[framework][hot-update] Asset "${asset.key}" failed after ${attempt} attempt(s): ${err instanceof Error ? err.message : String(err)}`);
                        }
                    }
                }
            }
        }
        catch (unexpectedError) {
            flushCheckpoint(true);
            throw unexpectedError;
        }
        if (failedAssets.length > 0) {
            flushCheckpoint(true);
            return {
                versionId: request.versionId,
                version: plan.remoteManifest.version,
                manifestHash: plan.manifestHash,
                totalFiles,
                totalBytes,
                downloadedFiles,
                downloadedBytes,
                searchPaths: [formalSlotRoot],
                resumed,
                failedAssets,
                manifest: toManifestInfo(plan.remoteManifest, plan.manifestHash, totalFiles, totalBytes)
            };
        }
        // 写入完整清单并移除临时断点文件后原子提交为正式版本槽
        const verifySpeedSnap = speedTracker.sample(downloadedBytes, totalBytes, Date.now(), false);
        reportProgress(buildProgressSnapshot("verify", downloadedFiles, totalFiles, downloadedBytes, totalBytes, "", verifySpeedSnap, resumed, 0));
        fs.writeText(joinHotUpdatePath(tempSlotRoot, SLOT_MANIFEST_FILE_NAME), plan.remoteManifestRaw);
        fs.removeFile(checkpointPath);
        commitTempSlotToFormal(fs, tempSlotRoot, formalSlotRoot);
        const resolvedSearchPaths = buildSlotSearchPaths(formalSlotRoot, plan.remoteManifest.searchPaths);
        return {
            versionId: request.versionId,
            version: plan.remoteManifest.version,
            manifestHash: plan.manifestHash,
            totalFiles,
            totalBytes,
            downloadedFiles,
            downloadedBytes,
            searchPaths: resolvedSearchPaths,
            resumed,
            failedAssets: [],
            manifest: {
                ...toManifestInfo(plan.remoteManifest, plan.manifestHash, totalFiles, totalBytes),
                searchPaths: resolvedSearchPaths
            }
        };
    }
    /**
     * 恢复未完成的断点续传下载任务。
     * @param request 下载请求。
     * @param reportProgress 进度上报回调。
     * @returns 下载结果。
     */
    async resumeUpdate(request, reportProgress) {
        return this.downloadUpdate({ ...request, mode: "resume" }, reportProgress);
    }
    /**
     * 将激活版本立即应用到宿主运行时。
     * @param version 目标版本槽信息。
     * @param context 应用原因上下文。
     */
    async applyVersion(version, context) {
        if (this._onApplyVersion) {
            await this._onApplyVersion(version, context, this._store);
        }
    }
    /**
     * 回退到内置包资源并通知宿主清理热更覆盖层。
     * @param context 应用原因上下文。
     */
    async rollbackToEmbedded(context) {
        if (this._onRollbackToEmbedded) {
            await this._onRollbackToEmbedded(context, this._store);
        }
    }
    /**
     * 释放缓存的差分计划引用。
     */
    dispose() {
        this._lastPlan = null;
    }
    async fetchText(url) {
        const res = await this._downloader.download({
            url,
            responseType: "text",
            timeoutMs: this._timeoutMs
        });
        if (res.status < 200 || res.status >= 300 || typeof res.text !== "string") {
            throw new FlFrameworkException(`[HotUpdate] Failed to download manifest "${url}" (HTTP ${res.status}).`);
        }
        return res.text;
    }
    resolveLocalBaseline(explicitLocalVersion) {
        const activeState = this._store.readActiveStateSync();
        if (activeState?.activeVersionId) {
            const activeVersion = this._store.readVersionSync(activeState.activeVersionId);
            if (activeVersion && activeVersion.health !== "broken" && activeVersion.status !== "broken") {
                const slotRoot = this._store.resolveSlotRoot(activeVersion.versionId);
                const manifestText = this._store.fs.readText(this._store.resolveSlotManifestPath(activeVersion.versionId));
                return {
                    version: explicitLocalVersion ?? activeVersion.version,
                    manifestHash: activeVersion.manifestHash || null,
                    slotRoot,
                    manifest: parseOptionalManifest(manifestText ?? undefined)
                };
            }
        }
        return {
            version: explicitLocalVersion ?? this._embeddedVersion,
            manifestHash: null,
            slotRoot: null,
            manifest: this._embeddedManifest
        };
    }
    buildDifferentialPlan(remoteManifest, remoteManifestRaw, manifestHash, baseline) {
        const packageBaseUrl = (this._remotePackageUrl
            ?? remoteManifest.packageUrl
            ?? dirnameHotUpdatePath(this._remoteManifestUrl)).replace(/\/+$/, "");
        const remoteAssets = remoteManifest.assets ?? {};
        const baselineAssets = baseline.manifest?.assets ?? {};
        const allAssets = [];
        const downloadAssets = [];
        const keys = Object.keys(remoteAssets).sort();
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const item = remoteAssets[key] ?? {};
            const relativePath = (item.path ?? key).replace(/^[\\/]+/, "").replace(/\\/g, "/");
            const md5 = (item.md5 ?? "").toLowerCase();
            const size = typeof item.size === "number" && item.size >= 0 ? item.size : 0;
            const prevItem = baselineAssets[key];
            const prevMd5 = (prevItem?.md5 ?? "").toLowerCase();
            const prevPath = (prevItem?.path ?? key).replace(/^[\\/]+/, "").replace(/\\/g, "/");
            const unchangedInBaseline = Boolean(md5 && prevMd5 && md5 === prevMd5);
            if (unchangedInBaseline && baseline.slotRoot) {
                const candidateLocalPath = joinHotUpdatePath(baseline.slotRoot, prevPath);
                if (this._store.fs.fileExists(candidateLocalPath)) {
                    allAssets.push({
                        key,
                        relativePath,
                        md5,
                        size,
                        reuseFromPath: candidateLocalPath
                    });
                    continue;
                }
            }
            else if (unchangedInBaseline && !baseline.slotRoot && this._embeddedManifest) {
                // 内置包中已有完全一致的资源，无需下载
                allAssets.push({
                    key,
                    relativePath,
                    md5,
                    size,
                    reuseFromPath: null
                });
                continue;
            }
            const entry = {
                key,
                relativePath,
                md5,
                size,
                reuseFromPath: null
            };
            allAssets.push(entry);
            downloadAssets.push(entry);
        }
        return {
            remoteManifest,
            remoteManifestRaw,
            manifestHash,
            packageBaseUrl,
            allAssets,
            downloadAssets
        };
    }
    readCheckpoint(checkpointPath, expectedVersion, expectedHash) {
        const raw = this._store.fs.readText(checkpointPath);
        if (!raw) {
            return null;
        }
        try {
            const parsed = JSON.parse(raw);
            if (parsed.version === expectedVersion
                && parsed.manifestHash === expectedHash
                && parsed.completedAssets
                && typeof parsed.completedAssets === "object") {
                return parsed;
            }
            return null;
        }
        catch {
            return null;
        }
    }
}
function parseOptionalManifest(input) {
    if (!input) {
        return null;
    }
    if (typeof input === "string") {
        try {
            return parseManifestJson(input, "<embedded>");
        }
        catch {
            return null;
        }
    }
    return input;
}
function parseManifestJson(rawText, sourceLabel) {
    let parsed;
    try {
        parsed = JSON.parse(rawText);
    }
    catch (err) {
        throw new FlFrameworkException(`[HotUpdate] Invalid manifest JSON from "${sourceLabel}": ${err instanceof Error ? err.message : String(err)}`);
    }
    if (!parsed || typeof parsed !== "object" || typeof parsed.version !== "string" || !parsed.version.trim()) {
        throw new FlFrameworkException(`[HotUpdate] Manifest from "${sourceLabel}" is missing valid "version".`);
    }
    return parsed;
}
/**
 * 比较两个语义化版本号（如 `"1.3.1"` vs `"1.4.0"`）。
 * @param left 左版本号。
 * @param right 右版本号。
 * @returns `left > right` 返回 `1`，相等返回 `0`，小于返回 `-1`。
 */
function compareSemanticVersions(left, right) {
    const leftParts = left.trim().replace(/^v/i, "").split(/[.-]/);
    const rightParts = right.trim().replace(/^v/i, "").split(/[.-]/);
    const len = Math.max(leftParts.length, rightParts.length);
    for (let i = 0; i < len; i++) {
        const lRaw = leftParts[i] ?? "0";
        const rRaw = rightParts[i] ?? "0";
        const lNum = Number(lRaw);
        const rNum = Number(rRaw);
        if (!Number.isNaN(lNum) && !Number.isNaN(rNum)) {
            if (lNum !== rNum) {
                return lNum > rNum ? 1 : -1;
            }
        }
        else if (lRaw !== rRaw) {
            return lRaw > rRaw ? 1 : -1;
        }
    }
    return 0;
}
function isNativeUpgradeRequired(currentNativeVersion, manifest) {
    if (!currentNativeVersion || !manifest.minNativeVersion) {
        return false;
    }
    return compareSemanticVersions(currentNativeVersion, manifest.minNativeVersion) < 0;
}
function toManifestInfo(manifest, manifestHash, totalFiles, totalBytes) {
    return {
        appId: manifest.appId,
        channel: manifest.channel,
        version: manifest.version,
        versionId: manifest.versionId ?? `v_${sanitizeSlotSegment(manifest.version)}`,
        manifestHash,
        nativeVersion: manifest.nativeVersion,
        minNativeVersion: manifest.minNativeVersion,
        maxNativeVersion: manifest.maxNativeVersion,
        engineVersion: manifest.engineVersion,
        forceUpdate: manifest.forceUpdate,
        preloadAllowed: manifest.preloadAllowed,
        rollbackAllowed: manifest.rollbackAllowed,
        totalFiles,
        totalBytes,
        searchPaths: manifest.searchPaths,
        raw: manifest
    };
}
function verifyBytesIntegrity(bytes, expectedMd5, expectedSize) {
    if (expectedSize > 0 && bytes.byteLength !== expectedSize) {
        return false;
    }
    if (expectedMd5 && computeHotUpdateMd5Hex(bytes) !== expectedMd5.toLowerCase()) {
        return false;
    }
    return true;
}
function joinUrl(baseUrl, relativePath) {
    return `${baseUrl.replace(/\/+$/, "")}/${relativePath.replace(/^\/+/, "")}`;
}
function buildProgressSnapshot(phase, downloadedFiles, totalFiles, downloadedBytes, totalBytes, currentAssetId, speedSnap, isResuming, retryCount) {
    return {
        phase,
        downloadedFiles,
        totalFiles,
        downloadedBytes,
        totalBytes,
        percentByFile: totalFiles > 0 ? Math.min(1, downloadedFiles / totalFiles) : 1,
        percentByBytes: totalBytes > 0 ? Math.min(1, downloadedBytes / totalBytes) : (totalFiles > 0 ? Math.min(1, downloadedFiles / totalFiles) : 1),
        currentAssetId,
        speedBytesPerSecond: speedSnap.bytesPerSecond,
        bytesPerSecond: speedSnap.bytesPerSecond,
        averageBytesPerSecond: speedSnap.averageBytesPerSecond,
        estimatedRemainingSeconds: speedSnap.etaSeconds,
        etaSeconds: speedSnap.etaSeconds,
        isResuming,
        retryCount
    };
}
function commitTempSlotToFormal(fs, tempSlotRoot, formalSlotRoot) {
    // 若 formalSlotRoot 已包含 state.json，先备份保留它
    const existingStateText = fs.readText(joinHotUpdatePath(formalSlotRoot, SLOT_STATE_FILE_NAME));
    if (fs.rename) {
        fs.removeDirectory(formalSlotRoot);
        if (fs.rename(tempSlotRoot, formalSlotRoot)) {
            if (existingStateText && !fs.fileExists(joinHotUpdatePath(formalSlotRoot, SLOT_STATE_FILE_NAME))) {
                fs.writeText(joinHotUpdatePath(formalSlotRoot, SLOT_STATE_FILE_NAME), existingStateText);
            }
            return;
        }
    }
    throw new FlFrameworkException(`[HotUpdate] VirtualFileSystem failed to commit temporary slot "${tempSlotRoot}" -> "${formalSlotRoot}".`);
}
function buildSlotSearchPaths(formalSlotRoot, manifestSearchPaths) {
    const out = [formalSlotRoot];
    if (manifestSearchPaths) {
        for (let i = 0; i < manifestSearchPaths.length; i++) {
            const rel = manifestSearchPaths[i].trim();
            if (!rel || rel === "." || rel === "./") {
                continue;
            }
            const resolved = joinHotUpdatePath(formalSlotRoot, rel);
            if (!out.includes(resolved)) {
                out.push(resolved);
            }
        }
    }
    return out;
}

const GODOT_FILE_WRITE_MODE = 2;
let cachedGodotHostProbe;
/**
 * 自动探测当前运行时的 Godot 热更新宿主命名空间。
 * @param explicitHost 可选显式注入宿主。
 * @returns 解析到的宿主对象或 `null`。
 */
function resolveGodotHotUpdateHost(explicitHost) {
    if (explicitHost) {
        return explicitHost;
    }
    const globalCandidate = globalThis.godot;
    if (globalCandidate && (globalCandidate.FileAccess || globalCandidate.ProjectSettings)) {
        return globalCandidate;
    }
    if (cachedGodotHostProbe !== undefined) {
        return cachedGodotHostProbe;
    }
    if (typeof require === "function") {
        try {
            const mod = require("godot");
            if (mod && (mod.FileAccess || mod.ProjectSettings)) {
                cachedGodotHostProbe = mod;
                return mod;
            }
        }
        catch {
            // 非 Godot 原生宿主环境忽略
        }
    }
    cachedGodotHostProbe = null;
    return null;
}
function isGodotErrorOk(result) {
    if (result === undefined) {
        return true;
    }
    if (typeof result === "boolean") {
        return result;
    }
    if (typeof result === "bigint") {
        return result === 0n;
    }
    return result === 0;
}
/**
 * 基于 Godot 4 `FileAccess` / `DirAccess` 的 `user://` 热更新虚拟文件系统实现。
 */
class GodotHotUpdateFileSystem {
    _host;
    _writableRoot;
    /**
     * 创建 Godot 热更新文件系统适配器。
     * @param host 可选显式注入的 Godot 宿主桥接对象。
     * @param writableRoot 默认可写根目录（默认 `"user://"`）。
     */
    constructor(host, writableRoot = "user://") {
        const resolved = resolveGodotHotUpdateHost(host);
        if (!resolved?.FileAccess || !resolved?.DirAccess) {
            throw new FlFrameworkException("[GodotHotUpdate] Missing Godot FileAccess/DirAccess host; pass fs or godotHost in options.");
        }
        this._host = resolved;
        this._writableRoot = normalizeHotUpdatePath(writableRoot);
    }
    /**
     * 获取 Godot 默认可写根目录（`user://`）。
     * @returns 可写根目录字符串。
     */
    getWritableRoot() {
        return this._writableRoot;
    }
    /**
     * 判断文件是否存在。
     * @param filePath 文件路径。
     * @returns 存在时返回 `true`。
     */
    fileExists(filePath) {
        return Boolean(this._host.FileAccess.file_exists(normalizeHotUpdatePath(filePath)));
    }
    /**
     * 判断目录是否存在。
     * @param dirPath 目录路径。
     * @returns 存在时返回 `true`。
     */
    directoryExists(dirPath) {
        return Boolean(this._host.DirAccess.dir_exists_absolute(normalizeHotUpdatePath(dirPath)));
    }
    /**
     * 递归确保目录存在。
     * @param dirPath 目录路径。
     * @returns 成功或已存在返回 `true`。
     */
    ensureDirectory(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        if (this.directoryExists(norm)) {
            return true;
        }
        const res = this._host.DirAccess.make_dir_recursive_absolute(norm);
        return isGodotErrorOk(res) || this.directoryExists(norm);
    }
    /**
     * 读取 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @returns 文件文本或 `null`。
     */
    readText(filePath) {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return null;
        }
        return this._host.FileAccess.get_file_as_string(norm);
    }
    /**
     * 写入 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @param content 文本内容。
     * @returns 写入成功返回 `true`。
     */
    writeText(filePath, content) {
        const norm = normalizeHotUpdatePath(filePath);
        this.ensureParentDir(norm);
        const writeFlag = this._host.FileAccess.ModeFlags?.WRITE ?? GODOT_FILE_WRITE_MODE;
        const handle = this._host.FileAccess.open(norm, writeFlag);
        if (!handle || typeof handle.store_string !== "function") {
            return false;
        }
        try {
            const ok = handle.store_string(content);
            handle.flush?.();
            return ok !== false;
        }
        finally {
            handle.close?.();
        }
    }
    /**
     * 读取二进制文件字节。
     * @param filePath 文件路径。
     * @returns `Uint8Array` 或 `null`。
     */
    readBytes(filePath) {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return null;
        }
        const raw = this._host.FileAccess.get_file_as_bytes(norm);
        if (raw instanceof Uint8Array) {
            return raw;
        }
        if (raw instanceof ArrayBuffer) {
            return new Uint8Array(raw);
        }
        return Array.isArray(raw) || (raw && typeof raw.length === "number")
            ? Uint8Array.from(raw)
            : null;
    }
    /**
     * 写入二进制文件字节。
     * @param filePath 文件路径。
     * @param data 字节视图。
     * @returns 写入成功返回 `true`。
     */
    writeBytes(filePath, data) {
        const norm = normalizeHotUpdatePath(filePath);
        this.ensureParentDir(norm);
        const writeFlag = this._host.FileAccess.ModeFlags?.WRITE ?? GODOT_FILE_WRITE_MODE;
        const handle = this._host.FileAccess.open(norm, writeFlag);
        if (!handle || typeof handle.store_buffer !== "function") {
            return false;
        }
        try {
            const ok = handle.store_buffer(data);
            handle.flush?.();
            return ok !== false;
        }
        finally {
            handle.close?.();
        }
    }
    /**
     * 删除单个文件。
     * @param filePath 文件路径。
     * @returns 删除成功或文件不存在时返回 `true`。
     */
    removeFile(filePath) {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return true;
        }
        return isGodotErrorOk(this._host.DirAccess.remove_absolute(norm));
    }
    /**
     * 递归删除目录及其全部内容。
     * @param dirPath 目录路径。
     * @returns 删除成功返回 `true`。
     */
    removeDirectory(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        if (!this.directoryExists(norm)) {
            return true;
        }
        const dirApi = this._host.DirAccess;
        if (dirApi.get_files_at) {
            const files = dirApi.get_files_at(norm);
            for (let i = 0; i < files.length; i++) {
                this.removeFile(joinHotUpdatePath(norm, files[i]));
            }
        }
        if (dirApi.get_directories_at) {
            const subDirs = dirApi.get_directories_at(norm);
            for (let i = 0; i < subDirs.length; i++) {
                const sub = subDirs[i];
                if (sub && sub !== "." && sub !== "..") {
                    this.removeDirectory(joinHotUpdatePath(norm, sub));
                }
            }
        }
        return isGodotErrorOk(dirApi.remove_absolute(norm));
    }
    /**
     * 重命名目录或文件（若底层跨区不支持则回退为递归拷贝加删除）。
     * @param fromPath 原路径。
     * @param toPath 目标路径。
     * @returns 成功返回 `true`。
     */
    rename(fromPath, toPath) {
        const fromNorm = normalizeHotUpdatePath(fromPath);
        const toNorm = normalizeHotUpdatePath(toPath);
        const dirApi = this._host.DirAccess;
        if (dirApi.rename_absolute) {
            const res = dirApi.rename_absolute(fromNorm, toNorm);
            if (isGodotErrorOk(res)) {
                return true;
            }
        }
        if (this.directoryExists(fromNorm) && this.copyDirectoryFallback(fromNorm, toNorm)) {
            this.removeDirectory(fromNorm);
            return true;
        }
        return false;
    }
    /**
     * 列出指定目录下的直接子目录名称。
     * @param dirPath 父目录路径。
     * @returns 子目录名称列表。
     */
    listSubdirectories(dirPath) {
        const norm = normalizeHotUpdatePath(dirPath);
        if (!this.directoryExists(norm) || !this._host.DirAccess.get_directories_at) {
            return [];
        }
        const raw = this._host.DirAccess.get_directories_at(norm);
        const out = [];
        for (let i = 0; i < raw.length; i++) {
            const name = raw[i];
            if (name && name !== "." && name !== "..") {
                out.push(name);
            }
        }
        return out;
    }
    ensureParentDir(filePath) {
        const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(filePath);
        if (protoMatch) {
            const idx = protoMatch[2].lastIndexOf("/");
            if (idx > 0) {
                this.ensureDirectory(`${protoMatch[1]}${protoMatch[2].slice(0, idx)}`);
            }
            return;
        }
        const idx = filePath.lastIndexOf("/");
        if (idx > 0) {
            this.ensureDirectory(filePath.slice(0, idx));
        }
    }
    copyDirectoryFallback(srcDir, dstDir) {
        const dirApi = this._host.DirAccess;
        if (!dirApi.get_files_at || !dirApi.get_directories_at) {
            return false;
        }
        this.ensureDirectory(dstDir);
        const files = dirApi.get_files_at(srcDir);
        for (let i = 0; i < files.length; i++) {
            const name = files[i];
            const bytes = this.readBytes(joinHotUpdatePath(srcDir, name));
            if (!bytes || !this.writeBytes(joinHotUpdatePath(dstDir, name), bytes)) {
                return false;
            }
        }
        const dirs = dirApi.get_directories_at(srcDir);
        for (let i = 0; i < dirs.length; i++) {
            const sub = dirs[i];
            if (sub && sub !== "." && sub !== "..") {
                if (!this.copyDirectoryFallback(joinHotUpdatePath(srcDir, sub), joinHotUpdatePath(dstDir, sub))) {
                    return false;
                }
            }
        }
        return true;
    }
}

let currentGodotRuntimeState = {
    activeVersionId: null,
    searchPaths: [],
    mountedResourcePacks: [],
    activeScriptFiles: [],
    fs: null
};
/**
 * 获取当前 Godot 热更新覆盖层运行时状态快照。
 * @returns 当前运行时快照。
 */
function getGodotHotUpdateRuntimeState() {
    return {
        activeVersionId: currentGodotRuntimeState.activeVersionId,
        searchPaths: currentGodotRuntimeState.searchPaths,
        mountedResourcePacks: [...currentGodotRuntimeState.mountedResourcePacks],
        activeScriptFiles: currentGodotRuntimeState.activeScriptFiles
    };
}
/**
 * 解析逻辑相对路径在当前 Godot 热更覆盖层中的优先实际路径（命中 `user://` 热更槽文件时优先返回热更路径，否则返回 `res://` 路径）。
 * @param relativeAssetPath 逻辑相对路径（如 `"scripts/godotjs/app.js"` 或 `"res://config/item.json"`）。
 * @param explicitFs 可选显式文件系统。
 * @returns 优先命中的热更路径或默认 `res://` 路径。
 */
function resolveGodotHotUpdateOverlayPath(relativeAssetPath, explicitFs) {
    const cleanRel = relativeAssetPath.trim().replace(/^res:\/\//i, "").replace(/^[\\/]+/, "");
    const fs = explicitFs ?? currentGodotRuntimeState.fs;
    if (fs && currentGodotRuntimeState.searchPaths.length > 0) {
        for (let i = 0; i < currentGodotRuntimeState.searchPaths.length; i++) {
            const candidate = joinHotUpdatePath(currentGodotRuntimeState.searchPaths[i], cleanRel);
            if (fs.fileExists(candidate)) {
                return candidate;
            }
        }
    }
    return `res://${cleanRel}`;
}
/**
 * 在 Godot 主场景与 GodotJS 业务脚本启动前同步执行热更健康检查、坏包自动回滚及 `.pck` 资源包挂载。
 * @param options Godot 启动前热更新配置。
 * @returns 启动挂载结果。
 */
function applyGodotHotUpdateBoot(options) {
    let store;
    try {
        const fs = options.fs ?? new GodotHotUpdateFileSystem(options.godotHost);
        store = new VirtualFileHotUpdateVersionStore({
            appId: options.appId,
            channel: options.channel,
            fs,
            storageRoot: options.storageRoot
        });
    }
    catch (error) {
        return {
            applied: false,
            activeVersionId: null,
            searchPaths: [],
            mountedPacks: [],
            activeScriptFiles: [],
            rolledBack: false,
            reason: error instanceof Error ? error.message : String(error)
        };
    }
    let mountedPacks = [];
    let activeScriptFiles = [];
    const bootResult = applyHotUpdateBootState(store, options, (activeVersionId, searchPaths) => {
        const mountResult = mountSlotIntoGodotRuntime(store, activeVersionId, searchPaths, options);
        mountedPacks = mountResult.mountedPacks;
        activeScriptFiles = mountResult.scriptFiles;
    });
    if (!bootResult.applied) {
        currentGodotRuntimeState = {
            activeVersionId: null,
            searchPaths: [],
            mountedResourcePacks: [],
            activeScriptFiles: [],
            fs: store.fs
        };
    }
    return {
        ...bootResult,
        mountedPacks,
        activeScriptFiles
    };
}
/**
 * 创建开箱即用的 Godot 热更新服务（内置清单差分、节流断点续传、`.pck` 自动挂载与脚本覆盖路由）。
 * @param options Godot 热更新服务配置。
 * @returns `FLHotUpdateService` 实例。
 */
function createGodotHotUpdateService(options) {
    const fs = options.fs ?? new GodotHotUpdateFileSystem(options.godotHost);
    const versionStore = new VirtualFileHotUpdateVersionStore({
        appId: options.appId,
        channel: options.channel,
        fs,
        storageRoot: options.storageRoot
    });
    const backend = new ManifestFileHotUpdateBackend({
        versionStore,
        remoteManifestUrl: options.remoteManifestUrl,
        remoteVersionUrl: options.remoteVersionUrl,
        remotePackageUrl: options.remotePackageUrl,
        embeddedVersion: options.embeddedVersion,
        embeddedManifest: options.embeddedManifest,
        downloader: options.downloader,
        requestTimeoutMs: options.requestTimeoutMs,
        maxAssetRetries: options.maxAssetRetries,
        onApplyVersion: async (version, context) => {
            const paths = version.searchPaths.length > 0
                ? version.searchPaths
                : [versionStore.resolveSlotRoot(version.versionId)];
            mountSlotIntoGodotRuntime(versionStore, version.versionId, paths, options);
            if (options.onApplyRuntimeHook) {
                await options.onApplyRuntimeHook(getGodotHotUpdateRuntimeState(), context);
            }
        },
        onRollbackToEmbedded: async (context) => {
            currentGodotRuntimeState = {
                activeVersionId: null,
                searchPaths: [],
                mountedResourcePacks: [...currentGodotRuntimeState.mountedResourcePacks],
                activeScriptFiles: [],
                fs
            };
            if (options.onApplyRuntimeHook) {
                await options.onApplyRuntimeHook(getGodotHotUpdateRuntimeState(), context);
            }
        }
    });
    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
}
function mountSlotIntoGodotRuntime(store, versionId, searchPaths, options) {
    const slotRoot = store.resolveSlotRoot(versionId);
    const manifestRaw = store.fs.readText(store.resolveSlotManifestPath(versionId));
    const pckPaths = [];
    const scriptPaths = [];
    if (manifestRaw) {
        try {
            const manifest = JSON.parse(manifestRaw);
            const assets = manifest.assets ?? {};
            const keys = Object.keys(assets).sort();
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const relPath = (assets[key]?.path ?? key).replace(/^[\\/]+/, "");
                const fullPath = joinHotUpdatePath(slotRoot, relPath);
                if (/\.(pck|zip)$/i.test(relPath) && store.fs.fileExists(fullPath)) {
                    pckPaths.push(fullPath);
                }
                else if (/\.(mjs|cjs|js)$/i.test(relPath) && store.fs.fileExists(fullPath)) {
                    scriptPaths.push(fullPath);
                }
            }
        }
        catch {
            // 忽略解析异常，保持空挂载列表
        }
    }
    const host = resolveGodotHotUpdateHost(options.godotHost);
    const mountedPacks = [];
    if (host?.ProjectSettings?.load_resource_pack) {
        const replaceFiles = options.replacePackFiles !== false;
        for (let i = 0; i < pckPaths.length; i++) {
            const packPath = pckPaths[i];
            const ok = host.ProjectSettings.load_resource_pack(packPath, replaceFiles, 0);
            if (ok) {
                mountedPacks.push(packPath);
                if (!currentGodotRuntimeState.mountedResourcePacks.includes(packPath)) {
                    currentGodotRuntimeState.mountedResourcePacks.push(packPath);
                }
                FLLogger.info(`[framework][godot][hot-update] Mounted resource pack: ${packPath}`);
            }
            else {
                FLLogger.warn(`[framework][godot][hot-update] Failed to mount resource pack: ${packPath}`);
            }
        }
    }
    currentGodotRuntimeState = {
        activeVersionId: versionId,
        searchPaths: [...searchPaths],
        mountedResourcePacks: currentGodotRuntimeState.mountedResourcePacks,
        activeScriptFiles: scriptPaths,
        fs: store.fs
    };
    if (scriptPaths.length > 0) {
        options.onScriptsMounted?.(scriptPaths, versionId);
    }
    return { mountedPacks, scriptFiles: scriptPaths };
}

var index = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLHotUpdateService: FLHotUpdateService,
    FetchHotUpdateDownloader: FetchHotUpdateDownloader,
    HotUpdateSpeedTracker: HotUpdateSpeedTracker,
    InMemoryHotUpdateFileSystem: InMemoryHotUpdateFileSystem,
    ManifestFileHotUpdateBackend: ManifestFileHotUpdateBackend,
    VirtualFileHotUpdateVersionStore: VirtualFileHotUpdateVersionStore,
    applyHotUpdateBootState: applyHotUpdateBootState,
    compareSemanticVersions: compareSemanticVersions,
    computeHotUpdateMd5Hex: computeHotUpdateMd5Hex,
    formatHotUpdateEta: formatHotUpdateEta,
    formatHotUpdateSpeed: formatHotUpdateSpeed,
    joinHotUpdatePath: joinHotUpdatePath,
    normalizeHotUpdatePath: normalizeHotUpdatePath
});

/*
 * @Description: Godot 热更新按需子路径入口（包含框架热更服务与 Godot user:// + .pck + 脚本覆盖层后端实现）。
 */
/**
 * Godot 热更新桥接函数门面。
 */
const godotHotUpdateAdapter = {
    applyGodotHotUpdateBoot,
    createGodotHotUpdateService,
    getGodotHotUpdateRuntimeState,
    resolveGodotHotUpdateOverlayPath
};

export { FLHotUpdateService, FetchHotUpdateDownloader, GodotHotUpdateFileSystem, HotUpdateSpeedTracker, InMemoryHotUpdateFileSystem, ManifestFileHotUpdateBackend, VirtualFileHotUpdateVersionStore, applyGodotHotUpdateBoot, applyHotUpdateBootState, compareSemanticVersions, computeHotUpdateMd5Hex, createGodotHotUpdateService, formatHotUpdateEta, formatHotUpdateSpeed, getGodotHotUpdateRuntimeState, godotHotUpdateAdapter, index as hotUpdate, joinHotUpdatePath, normalizeHotUpdatePath, resolveGodotHotUpdateHost, resolveGodotHotUpdateOverlayPath };
