import { FLLogger, FlFrameworkException, recordRuntimeProfilerTimelineEvent, decodeUtf8, encodeUtf8 } from './fl-framework.mjs';
import { native, sys } from 'cc';

const ACTIVE_FILE_NAME$1 = "active.json";
const HISTORY_FILE_NAME$1 = "history.json";
const SLOTS_DIR_NAME$1 = "slots";
class CocosHotUpdateFileVersionStore {
    _appId;
    _channel;
    _fileUtils;
    _rootPath;
    constructor(options) {
        if (!options.appId) {
            throw new Error("Cocos hot update appId is invalid.");
        }
        if (!options.channel) {
            throw new Error("Cocos hot update channel is invalid.");
        }
        this._appId = options.appId;
        this._channel = options.channel;
        this._fileUtils = options.fileUtils ?? resolveCocosHotUpdateFileUtils();
        this._rootPath = normalizePath(options.storageRoot ?? this.createDefaultRootPath());
        this.ensureDirectory(this._rootPath);
        this.ensureDirectory(this.slotsRootPath);
    }
    get rootPath() {
        return this._rootPath;
    }
    get slotsRootPath() {
        return joinPath(this._rootPath, SLOTS_DIR_NAME$1);
    }
    get activeStatePath() {
        return joinPath(this._rootPath, ACTIVE_FILE_NAME$1);
    }
    get historyPath() {
        return joinPath(this._rootPath, HISTORY_FILE_NAME$1);
    }
    resolveSlotRoot(versionId) {
        return joinPath(this.slotsRootPath, sanitizePathSegment(versionId));
    }
    resolveSlotStatePath(versionId) {
        return joinPath(this.resolveSlotRoot(versionId), "state.json");
    }
    async getActiveState() {
        return this.readActiveStateSync();
    }
    async writeActiveState(state) {
        this.writeActiveStateSync(state);
    }
    async clearActiveState() {
        this.clearActiveStateSync();
    }
    async listVersions() {
        return this.listVersionsSync();
    }
    async getVersion(versionId) {
        return this.readVersionSync(versionId);
    }
    async saveVersion(version) {
        this.writeVersionSync(version);
    }
    async deleteVersion(versionId) {
        const slotRoot = this.resolveSlotRoot(versionId);
        if (!this._fileUtils.isDirectoryExist(slotRoot)) {
            return false;
        }
        const removed = this._fileUtils.removeDirectory(slotRoot);
        if (removed) {
            this.removeVersionFromHistory(versionId);
        }
        return removed;
    }
    readActiveStateSync() {
        return this.readJsonFile(this.activeStatePath);
    }
    writeActiveStateSync(state) {
        this.writeJsonFile(this.activeStatePath, state);
    }
    clearActiveStateSync() {
        if (this._fileUtils.isFileExist(this.activeStatePath)) {
            this._fileUtils.removeFile(this.activeStatePath);
        }
    }
    listVersionsSync() {
        const versionIds = new Set();
        for (const versionId of this.readHistoryVersionIds()) {
            versionIds.add(versionId);
        }
        for (const versionId of this.readDirectoryVersionIds()) {
            versionIds.add(versionId);
        }
        const activeState = this.readActiveStateSync();
        if (activeState?.activeVersionId) {
            versionIds.add(activeState.activeVersionId);
        }
        if (activeState?.previousVersionId) {
            versionIds.add(activeState.previousVersionId);
        }
        const versions = [];
        for (const versionId of versionIds) {
            if (!versionId) {
                continue;
            }
            const version = this.readVersionSync(versionId);
            if (version) {
                versions.push(version);
            }
        }
        return versions.sort((left, right) => left.createdAt - right.createdAt);
    }
    readVersionSync(versionId) {
        if (!versionId) {
            return null;
        }
        return this.readJsonFile(this.resolveSlotStatePath(versionId));
    }
    writeVersionSync(version) {
        this.ensureDirectory(this.resolveSlotRoot(version.versionId));
        this.writeJsonFile(this.resolveSlotStatePath(version.versionId), version);
        this.addVersionToHistory(version.versionId);
    }
    createDefaultRootPath() {
        return joinPath(this._fileUtils.getWritablePath(), "fl-framework-hot-update", sanitizePathSegment(this._appId), sanitizePathSegment(this._channel));
    }
    readJsonFile(filePath) {
        if (!this._fileUtils.isFileExist(filePath)) {
            return null;
        }
        try {
            const content = this._fileUtils.getStringFromFile(filePath);
            if (!content) {
                return null;
            }
            return JSON.parse(content);
        }
        catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update] read json failed: ${filePath}`, error);
            return null;
        }
    }
    writeJsonFile(filePath, value) {
        const dirPath = getPathDir$1(filePath);
        this.ensureDirectory(dirPath);
        const ok = this._fileUtils.writeStringToFile(JSON.stringify(value, null, 2), filePath);
        if (!ok) {
            throw new Error(`Write hot update file failed: ${filePath}`);
        }
    }
    readHistoryVersionIds() {
        const history = this.readJsonFile(this.historyPath);
        if (!history || !Array.isArray(history.versionIds)) {
            return [];
        }
        return history.versionIds
            .filter((versionId) => typeof versionId === "string")
            .map((versionId) => versionId.trim())
            .filter((versionId) => versionId.length > 0);
    }
    writeHistoryVersionIds(versionIds) {
        const uniqueVersionIds = Array.from(new Set(versionIds.filter((versionId) => versionId.length > 0)));
        this.writeJsonFile(this.historyPath, {
            updatedAt: Date.now(),
            versionIds: uniqueVersionIds
        });
    }
    addVersionToHistory(versionId) {
        const versionIds = this.readHistoryVersionIds();
        if (!versionIds.includes(versionId)) {
            versionIds.push(versionId);
        }
        this.writeHistoryVersionIds(versionIds);
    }
    removeVersionFromHistory(versionId) {
        if (!this._fileUtils.isFileExist(this.historyPath)) {
            return;
        }
        this.writeHistoryVersionIds(this.readHistoryVersionIds().filter((item) => item !== versionId));
    }
    readDirectoryVersionIds() {
        if (!this._fileUtils.isDirectoryExist(this.slotsRootPath)) {
            return [];
        }
        if (!this._fileUtils.listFiles) {
            return [];
        }
        let entries;
        try {
            entries = this._fileUtils.listFiles?.(this.slotsRootPath);
        }
        catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update] list versions failed: ${this.slotsRootPath}`, error);
            return [];
        }
        if (!isIterableStringCollection(entries)) {
            return [];
        }
        const versionIds = [];
        for (const entry of entries) {
            const versionId = getVersionIdFromListEntry(entry);
            if (versionId) {
                versionIds.push(versionId);
            }
        }
        return versionIds;
    }
    ensureDirectory(dirPath) {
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
}
function resolveCocosHotUpdateFileUtils() {
    if (!native?.fileUtils) {
        throw new Error("Cocos hot update file utils are only available on native runtime.");
    }
    return native.fileUtils;
}
function normalizePath(path) {
    return path.replace(/\\/g, "/").replace(/\/+/g, "/");
}
function joinPath(...parts) {
    const joined = parts
        .filter((part) => part != null && part.length > 0)
        .join("/");
    return normalizePath(joined);
}
function sanitizePathSegment(value) {
    return value.trim().replace(/[^a-zA-Z0-9._-]/g, "_") || "default";
}
function getPathDir$1(filePath) {
    const normalized = normalizePath(filePath);
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(0, index) : "";
}
function getPathBasename$1(filePath) {
    const normalized = normalizePath(filePath).replace(/\/$/, "");
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(index + 1) : normalized;
}
function getVersionIdFromListEntry(entry) {
    const normalized = normalizePath(entry).replace(/\/$/, "");
    if (getPathBasename$1(normalized) === "state.json") {
        return getPathBasename$1(getPathDir$1(normalized));
    }
    return getPathBasename$1(normalized);
}
function isIterableStringCollection(value) {
    if (typeof value === "string" || value == null) {
        return false;
    }
    if (typeof value[Symbol.iterator] !== "function") {
        return false;
    }
    for (const item of value) {
        if (typeof item !== "string") {
            return false;
        }
    }
    return true;
}

const COCOS_TEMP_PACKAGE_SUFFIX$2 = "_temp";
function applyCocosHotUpdateSearchPaths(options) {
    let store;
    try {
        store = new CocosHotUpdateFileVersionStore(options);
    }
    catch (error) {
        return {
            activeVersionId: null,
            applied: false,
            reason: formatError(error),
            rolledBack: false,
            searchPaths: []
        };
    }
    const fileUtils = options.fileUtils ?? resolveCocosHotUpdateFileUtils();
    const activeState = store.readActiveStateSync();
    if (!activeState?.activeVersionId || activeState.searchPaths.length === 0) {
        return {
            activeVersionId: null,
            applied: false,
            reason: "no_active_version",
            rolledBack: false,
            searchPaths: []
        };
    }
    const rollbackResult = tryAutoRollback(store, activeState, options);
    const stateToApply = rollbackResult.state;
    if (!stateToApply?.activeVersionId || stateToApply.searchPaths.length === 0) {
        return {
            activeVersionId: null,
            applied: false,
            reason: rollbackResult.rolledBack ? "rolled_back_to_embedded" : "empty_search_paths",
            rolledBack: rollbackResult.rolledBack,
            searchPaths: []
        };
    }
    const activeVersion = store.readVersionSync(stateToApply.activeVersionId);
    const versionSearchPaths = activeVersion
        ? createVersionSearchPathChain(store, activeVersion)
        : [...stateToApply.searchPaths];
    const embeddedSearchPaths = filterEmbeddedSearchPaths(store, fileUtils.getSearchPaths());
    const nextSearchPaths = mergeSearchPaths(versionSearchPaths, embeddedSearchPaths);
    fileUtils.setSearchPaths(nextSearchPaths);
    fileUtils.purgeCachedEntries?.();
    FLLogger.info(`[framework][cocos][hot-update] applied search paths: ${stateToApply.activeVersionId}`);
    return {
        activeVersionId: stateToApply.activeVersionId,
        applied: true,
        rolledBack: rollbackResult.rolledBack,
        searchPaths: nextSearchPaths
    };
}
function tryAutoRollback(store, activeState, options) {
    if (options.allowAutoRollback === false || !activeState.requiresHealthCheck) {
        return { rolledBack: false, state: activeState };
    }
    const maxPendingHealthBoots = options.maxPendingHealthBoots ?? 2;
    if (activeState.pendingHealthBoots < maxPendingHealthBoots) {
        const nextState = {
            ...activeState,
            pendingHealthBoots: activeState.pendingHealthBoots + 1
        };
        store.writeActiveStateSync(nextState);
        return { rolledBack: false, state: nextState };
    }
    if (!activeState.previousVersionId) {
        store.clearActiveStateSync();
        markActiveVersionBroken(store, activeState.activeVersionId);
        return { rolledBack: true, state: null };
    }
    const previousVersion = store.readVersionSync(activeState.previousVersionId);
    if (!previousVersion || !isBootRollbackTargetUsable(previousVersion)) {
        store.clearActiveStateSync();
        markActiveVersionBroken(store, activeState.activeVersionId);
        return { rolledBack: true, state: null };
    }
    markActiveVersionBroken(store, activeState.activeVersionId);
    const fallbackPreviousVersionId = findPreviousUsableVersionId(store, previousVersion, activeState.activeVersionId);
    const nextState = {
        activeVersionId: previousVersion.versionId,
        activatedAt: Date.now(),
        pendingHealthBoots: 0,
        previousVersionId: fallbackPreviousVersionId,
        requiresHealthCheck: true,
        searchPaths: createVersionSearchPathChain(store, previousVersion)
    };
    store.writeActiveStateSync(nextState);
    store.writeVersionSync({
        ...previousVersion,
        activatedAt: nextState.activatedAt,
        health: "pending",
        lastUsedAt: nextState.activatedAt,
        status: "active"
    });
    return { rolledBack: true, state: nextState };
}
function findPreviousUsableVersionId(store, targetVersion, brokenVersionId) {
    const candidate = store.listVersionsSync()
        .filter((version) => version.versionId !== targetVersion.versionId
        && version.versionId !== brokenVersionId
        && isBootRollbackTargetUsable(version)
        && version.createdAt <= targetVersion.createdAt)
        .sort((left, right) => right.createdAt - left.createdAt)[0];
    return candidate?.versionId ?? null;
}
function isBootRollbackTargetUsable(version) {
    return version.status !== "broken"
        && version.health !== "broken"
        && version.searchPaths.length > 0;
}
function markActiveVersionBroken(store, versionId) {
    if (!versionId) {
        return;
    }
    const brokenVersion = store.readVersionSync(versionId);
    if (!brokenVersion) {
        return;
    }
    store.writeVersionSync({
        ...brokenVersion,
        health: "broken",
        status: "broken"
    });
}
function createVersionSearchPathChain(store, version) {
    const versions = store.listVersionsSync()
        .filter((candidate) => candidate.versionId === version.versionId
        || (candidate.createdAt < version.createdAt
            && candidate.status !== "broken"
            && candidate.health !== "broken"))
        .sort((left, right) => right.createdAt - left.createdAt);
    return mergeSearchPaths([...version.searchPaths], versions.flatMap((candidate) => candidate.searchPaths));
}
function filterEmbeddedSearchPaths(store, searchPaths) {
    const managedSearchPathKeys = new Set(store.listVersionsSync()
        .flatMap((version) => version.searchPaths)
        .map(normalizeSearchPathKey));
    return sanitizeSearchPaths(store, searchPaths)
        .filter((searchPath) => !managedSearchPathKeys.has(normalizeSearchPathKey(searchPath)));
}
function sanitizeSearchPaths(store, searchPaths) {
    const sanitized = [];
    for (const searchPath of searchPaths) {
        const normalized = normalizePath(searchPath);
        if (!normalized || isTransientSearchPath(store, normalized) || sanitized.includes(normalized)) {
            continue;
        }
        sanitized.push(normalized);
    }
    return sanitized;
}
function isTransientSearchPath(store, searchPath) {
    const normalized = normalizePath(searchPath).replace(/\/+$/, "");
    const rootPath = normalizePath(store.rootPath).replace(/\/+$/, "");
    if (!normalized.startsWith(`${rootPath}/`)) {
        return false;
    }
    const relativePath = normalized.slice(rootPath.length + 1);
    return relativePath === "check-cache"
        || relativePath.startsWith("check-cache/")
        || relativePath.split("/").some((segment) => segment.endsWith(COCOS_TEMP_PACKAGE_SUFFIX$2));
}
function normalizeSearchPathKey(searchPath) {
    return normalizePath(searchPath).replace(/\/+$/, "");
}
function mergeSearchPaths(updateSearchPaths, currentSearchPaths) {
    const merged = [];
    for (const searchPath of [...updateSearchPaths, ...currentSearchPaths]) {
        if (searchPath && !merged.includes(searchPath)) {
            merged.push(searchPath);
        }
    }
    return merged;
}
function formatError(error) {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
}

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

const COCOS_HOT_UPDATE_SEARCH_PATHS_KEY$1 = "HotUpdateSearchPaths";
const COCOS_JS_HOT_UPDATE_RAW_TYPE = "cocos-js-hot-update";
const COCOS_PROJECT_MANIFEST_FILE_NAME = "project.manifest";
const COCOS_VERSION_MANIFEST_FILE_NAME$1 = "version.manifest";
const COCOS_DOWNLOAD_STATE_FILE_NAME = "download-state.json";
const COCOS_TEMP_PACKAGE_SUFFIX$1 = "_temp";
const COCOS_NATIVE_DOWNLOAD_TEMP_SUFFIX = ".fl-download";
const FL_RELEASE_GATE_FIELD$1 = "flReleaseGate";
const DEFAULT_TIMEOUT_MS = 15000;
class CocosJsHotUpdateBackend {
    _options;
    _versionStore;
    _fileUtils;
    _downloader;
    _binaryFileIoSupported = null;
    constructor(options) {
        this._options = options;
        this._versionStore = options.versionStore;
        this._fileUtils = options.fileUtils ?? resolveCocosHotUpdateFileUtils();
        this._downloader = options.downloader ?? new DefaultCocosJsHotUpdateDownloader();
    }
    async checkForUpdate(request) {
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
            ?? parseJsonObject(versionManifestText, "version.manifest");
        const releaseGate = providedVersionManifest?.releaseGate
            ?? this.normalizeReleaseGate(versionManifest[FL_RELEASE_GATE_FIELD$1]);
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
        const projectManifest = parseJsonObject(projectManifestText, "project.manifest");
        const packageUrl = this.resolvePackageUrl(projectManifest, versionManifest);
        const plan = this.createDownloadPlan(local, projectManifest, packageUrl);
        const manifestHash = md5(projectManifestText);
        const remoteProjectVersion = typeof projectManifest.version === "string"
            ? projectManifest.version
            : remoteVersion ?? "";
        const searchPaths = this.resolveSearchPaths(projectManifest, this._versionStore.resolveSlotRoot(sanitizePathSegment(remoteProjectVersion || manifestHash || "candidate")));
        const manifestInfo = {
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
        const snapshot = {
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
    async downloadUpdate(request, reportProgress) {
        return this.runDownload(request, reportProgress, false);
    }
    async resumeUpdate(request, reportProgress) {
        return this.runDownload(request, reportProgress, true);
    }
    applyVersion(version, context) {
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
    rollbackToEmbedded(_context) {
        const activeSearchPathSet = new Set(this._versionStore.listVersionsSync()
            .flatMap((version) => version.searchPaths)
            .map((searchPath) => this.normalizeSearchPathKey(searchPath)));
        const nextSearchPaths = this.sanitizeSearchPaths(this._fileUtils.getSearchPaths())
            .filter((searchPath) => !activeSearchPathSet.has(this.normalizeSearchPathKey(searchPath)));
        this._fileUtils.setSearchPaths(nextSearchPaths);
        this.clearBootSearchPaths();
        this._fileUtils.purgeCachedEntries?.();
        FLLogger.info("[framework][cocos][hot-update][js] rollback to embedded search paths");
    }
    async runDownload(request, reportProgress, resumeOnly) {
        const snapshot = this.requireSnapshot(request);
        const versionId = sanitizePathSegment(request.versionId || snapshot.projectManifest.version || snapshot.manifestHash || "candidate");
        const finalRoot = this._versionStore.resolveSlotRoot(versionId);
        const tempRoot = this.resolveTempSlotRoot(versionId);
        if (!resumeOnly && this._fileUtils.isDirectoryExist(tempRoot)) {
            this._fileUtils.removeDirectory(tempRoot);
        }
        this.ensureDirectory(tempRoot);
        this.writeStringFile(joinPath(tempRoot, COCOS_PROJECT_MANIFEST_FILE_NAME), snapshot.projectManifestText);
        this.writeStringFile(joinPath(tempRoot, COCOS_VERSION_MANIFEST_FILE_NAME$1), snapshot.versionManifestText);
        const state = resumeOnly ? this.readDownloadState(tempRoot) : null;
        const completedAssets = new Set(state?.completedAssets ?? []);
        const failedAssets = new Set();
        const inFlightBytes = new Map();
        const startedAt = this.now();
        let downloadedFiles = 0;
        let downloadedBytes = 0;
        let retryCountMax = 0;
        let currentAssetId = "";
        const emitProgress = (phase = "download_assets") => {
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
                percentByBytes: normalizeProgress$1(observedBytes, snapshot.plan.totalBytes),
                percentByFile: normalizeProgress$1(downloadedFiles, snapshot.plan.totalFiles),
                phase,
                retryCount: retryCountMax,
                speedBytesPerSecond,
                totalBytes: snapshot.plan.totalBytes,
                totalFiles: snapshot.plan.totalFiles
            });
        };
        emitProgress();
        const verifiedAssets = new Set();
        let dirtyCheckpointCount = 0;
        let lastCheckpointAt = this.now();
        const maybeCheckpointState = () => {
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
        }
        catch (error) {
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
        const manifestInfo = {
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
    async downloadPlanAsset(planAsset, targetPath, failedAssets, inFlightBytes, emitProgress) {
        const maxAttempts = this._options.retryFailedAssets === false ? 1 : 2;
        let lastError = null;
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
                }
                else if (!this.isFileValid(targetPath, planAsset.asset)) {
                    this._fileUtils.removeFile(targetPath);
                    throw new Error(`Asset md5/size mismatch: ${planAsset.id}`);
                }
                if (this._options.verifyAsset && !this._options.verifyAsset(targetPath, planAsset.asset)) {
                    this._fileUtils.removeFile(targetPath);
                    throw new Error(`Asset rejected by verifyAsset: ${planAsset.id}`);
                }
                return attempt - 1;
            }
            catch (error) {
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
    async readLocalManifestSnapshot(request) {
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
    readActiveProjectManifest(version) {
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
    readProjectManifestFromPath(filePath) {
        const resolvedPath = this.resolveFilePath(filePath);
        if (!this._fileUtils.isFileExist(resolvedPath)) {
            return { manifest: null, manifestPath: null };
        }
        try {
            return {
                manifest: parseJsonObject(this._fileUtils.getStringFromFile(resolvedPath), resolvedPath),
                manifestPath: resolvedPath
            };
        }
        catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update][js] read project manifest failed: ${resolvedPath}`, error);
            return { manifest: null, manifestPath: resolvedPath };
        }
    }
    createDownloadPlan(local, remoteManifest, packageUrl) {
        const remoteAssets = this.createAssetMap(remoteManifest);
        const assets = [];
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
                url: joinUrl$1(packageUrl, assetId)
            });
        }
        return {
            assets,
            totalBytes: assets.reduce((sum, asset) => sum + asset.size, 0),
            totalFiles: assets.length
        };
    }
    createAssetMap(manifest) {
        const result = new Map();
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
    createVersionOnlyCheckResult(request, local, versionManifest, versionManifestText, releaseGate) {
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
    readProvidedVersionManifestSnapshot(expectedUrl) {
        const source = this._options.versionManifestSnapshot;
        const snapshot = typeof source === "function" ? source() : source;
        if (!snapshot || typeof snapshot !== "object") {
            return null;
        }
        if (typeof snapshot.url === "string" && !manifestUrlsEqual$1(snapshot.url, expectedUrl)) {
            return null;
        }
        const raw = this.resolveSnapshotRaw(snapshot);
        if (!isRecord$1(raw)) {
            return null;
        }
        const versionManifest = raw;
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
            releaseGate: this.normalizeReleaseGate(snapshot.releaseGate ?? versionManifest[FL_RELEASE_GATE_FIELD$1]),
            remoteVersion,
            versionManifest,
            versionManifestText
        };
    }
    resolveSnapshotRaw(snapshot) {
        if (isRecord$1(snapshot.raw)) {
            return snapshot.raw;
        }
        if (typeof snapshot.text === "string" && snapshot.text.length > 0) {
            try {
                return JSON.parse(snapshot.text);
            }
            catch {
                return null;
            }
        }
        return snapshot.raw;
    }
    createNoUpdateCheckResult(request, local, versionManifest, versionManifestText, releaseGate) {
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
    shouldReadProjectManifest(local, remoteVersion, gate) {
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
    shouldForceActivateReadProjectManifest(local, gate) {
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
    releaseGateAppliesToLocalVersion(local, gate) {
        if (gate.appliesToVersions?.length && !gate.appliesToVersions.includes(local.version)) {
            return false;
        }
        if (gate.appliesToVersionIds?.length && (!local.versionId || !gate.appliesToVersionIds.includes(local.versionId))) {
            return false;
        }
        return true;
    }
    isReleaseGateTargetAlreadyActive(local, gate) {
        if (gate.targetVersionId && local.versionId === gate.targetVersionId) {
            return true;
        }
        if (gate.targetVersion && (local.version === gate.targetVersion || local.versionId === gate.targetVersion)) {
            return true;
        }
        return false;
    }
    isReleaseGateTargetKnownActive(gate) {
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
    isReleaseGateTargetKnownUsable(gate, statuses) {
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
    releaseGateTargetMatches(version, versionId, gate) {
        if (gate.targetVersionId && versionId === gate.targetVersionId) {
            return true;
        }
        if (gate.targetVersion && (version === gate.targetVersion || versionId === gate.targetVersion)) {
            return true;
        }
        return false;
    }
    hasManifestUpdate(localVersion, remoteVersion) {
        if (!remoteVersion) {
            return false;
        }
        return (this._options.versionCompare ?? defaultVersionCompare$1)(localVersion || "", remoteVersion) < 0;
    }
    shouldUseVersionManifestOnlyCheck(gate) {
        return gate?.phase === "disabled"
            || gate?.phase === "rollback"
            || gate?.phase === "rollback_to_embedded";
    }
    resolveRemoteProjectManifestUrl(localManifest, versionManifest) {
        const url = versionManifest.remoteManifestUrl || localManifest?.remoteManifestUrl;
        if (!url) {
            throw new Error("Cocos JS hot update manifest does not contain remoteManifestUrl.");
        }
        return url;
    }
    resolvePackageUrl(projectManifest, versionManifest) {
        const packageUrl = projectManifest.packageUrl || versionManifest.packageUrl;
        if (!packageUrl) {
            throw new Error("Cocos JS hot update manifest does not contain packageUrl.");
        }
        return normalizeUrl(packageUrl);
    }
    resolveSearchPaths(manifest, slotRoot) {
        const manifestSearchPaths = Array.isArray(manifest.searchPaths) ? manifest.searchPaths : [];
        const basePaths = manifestSearchPaths.length > 0 ? manifestSearchPaths : [""];
        return this.mergeSearchPaths(basePaths.map((searchPath) => {
            const normalized = normalizePath(searchPath);
            if (isAbsoluteSearchPath$1(normalized)) {
                return ensureTrailingSlash(normalized);
            }
            return ensureTrailingSlash(joinPath(slotRoot, normalized));
        }), []);
    }
    requireSnapshot(request) {
        const raw = request.checkResult?.raw;
        if (isRecord$1(raw)
            && raw.type === COCOS_JS_HOT_UPDATE_RAW_TYPE
            && raw.backend === "js"
            && isRecord$1(raw.projectManifest)
            && typeof raw.projectManifestText === "string"
            && isRecord$1(raw.versionManifest)
            && typeof raw.versionManifestText === "string"
            && isRecord$1(raw.plan)) {
            return raw;
        }
        throw new Error("Cocos JS hot update download requires a JS backend check snapshot.");
    }
    readDownloadState(tempRoot) {
        const statePath = joinPath(tempRoot, COCOS_DOWNLOAD_STATE_FILE_NAME);
        if (!this._fileUtils.isFileExist(statePath)) {
            return null;
        }
        try {
            return parseJsonObject(this._fileUtils.getStringFromFile(statePath), statePath);
        }
        catch {
            return null;
        }
    }
    writeDownloadState(tempRoot, versionId, snapshot, completedAssets, complete) {
        this.writeStringFile(joinPath(tempRoot, COCOS_DOWNLOAD_STATE_FILE_NAME), JSON.stringify({
            completedAssets: Array.from(completedAssets),
            complete,
            manifestHash: snapshot.manifestHash,
            plan: snapshot.plan.assets,
            updatedAt: this.now(),
            version: snapshot.projectManifest.version ?? versionId,
            versionId
        }));
    }
    async repairInterruptedSlots() {
        if (!this._fileUtils.listFiles || !this._fileUtils.isDirectoryExist(this._versionStore.slotsRootPath)) {
            return;
        }
        for (const entry of this._fileUtils.listFiles(this._versionStore.slotsRootPath)) {
            const normalized = normalizePath(entry).replace(/\/+$/, "");
            if (!this._fileUtils.isDirectoryExist(normalized)) {
                continue;
            }
            if (!normalized.endsWith(COCOS_TEMP_PACKAGE_SUFFIX$1)) {
                this.repairCommittedSlotState(normalized);
                continue;
            }
            const state = this.readDownloadState(normalized);
            if (!state?.complete) {
                continue;
            }
            const versionId = normalized.slice(0, -COCOS_TEMP_PACKAGE_SUFFIX$1.length).split("/").pop();
            if (!versionId) {
                continue;
            }
            try {
                const finalRoot = this._versionStore.resolveSlotRoot(versionId);
                this.commitTempSlot(normalized, finalRoot);
                this.writeRepairedVersionStateFromSlot(finalRoot, versionId, state);
            }
            catch (error) {
                FLLogger.warn(`[framework][cocos][hot-update][js] repair temp slot failed: ${normalized}`, error);
            }
        }
    }
    repairCommittedSlotState(slotRoot) {
        const versionId = getPathBasename(slotRoot);
        if (!versionId || versionId.endsWith(COCOS_TEMP_PACKAGE_SUFFIX$1) || this._versionStore.readVersionSync(versionId)) {
            return;
        }
        try {
            this.writeRepairedVersionStateFromSlot(slotRoot, versionId, null);
        }
        catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update][js] repair committed slot state failed: ${slotRoot}`, error);
        }
    }
    writeRepairedVersionStateFromSlot(slotRoot, versionId, state) {
        if (this._versionStore.readVersionSync(versionId)) {
            return;
        }
        const projectManifestPath = joinPath(slotRoot, COCOS_PROJECT_MANIFEST_FILE_NAME);
        if (!this._fileUtils.isFileExist(projectManifestPath)) {
            return;
        }
        const projectManifestText = this._fileUtils.getStringFromFile(projectManifestPath);
        const projectManifest = parseJsonObject(projectManifestText, projectManifestPath);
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
    commitTempSlot(tempRoot, finalRoot) {
        const normalizedTemp = normalizePath(tempRoot).replace(/\/+$/, "");
        const normalizedFinal = normalizePath(finalRoot).replace(/\/+$/, "");
        if (!normalizedTemp.endsWith(COCOS_TEMP_PACKAGE_SUFFIX$1)) {
            throw new Error(`Refuse to commit non-temp hot update slot: ${tempRoot}`);
        }
        if (!normalizedTemp.startsWith(`${normalizePath(this._versionStore.slotsRootPath).replace(/\/+$/, "")}/`)) {
            throw new Error(`Refuse to commit temp slot outside hot update root: ${tempRoot}`);
        }
        if (this._fileUtils.isDirectoryExist(normalizedFinal)) {
            this._fileUtils.removeDirectory(normalizedFinal);
        }
        else if (this._fileUtils.isFileExist(normalizedFinal)) {
            this._fileUtils.removeFile(normalizedFinal);
        }
        if (this._fileUtils.renameFile?.(normalizedTemp, normalizedFinal)) {
            return;
        }
        this.ensureDirectory(normalizedFinal);
        this.copyDirectory(normalizedTemp, normalizedFinal);
        this._fileUtils.removeDirectory(normalizedTemp);
    }
    copyDirectory(sourceRoot, destRoot) {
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
    listFilesRecursively(dirPath) {
        const result = [];
        if (this._fileUtils.listFilesRecursively) {
            this._fileUtils.listFilesRecursively(dirPath, result);
            return result;
        }
        const visit = (current) => {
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
    isFileValid(filePath, asset) {
        if (!this._fileUtils.isFileExist(filePath)) {
            return false;
        }
        const bytes = toBytes(this.readFileData(filePath));
        return this.isBytesValid(bytes, asset);
    }
    isBytesValid(bytes, asset) {
        if (typeof asset.size === "number" && bytes.length !== asset.size) {
            return false;
        }
        if (asset.md5 && md5(bytes) !== asset.md5) {
            return false;
        }
        return true;
    }
    readFileData(filePath) {
        if (this._fileUtils.getDataFromFile) {
            return this._fileUtils.getDataFromFile(filePath);
        }
        return this._fileUtils.getStringFromFile(filePath);
    }
    writeFileData(filePath, data) {
        this.ensureDirectory(getPathDir(filePath));
        let ok = false;
        if (typeof data === "string") {
            ok = this._fileUtils.writeStringToFile(data, filePath);
        }
        else if (this._fileUtils.writeDataToFile) {
            ok = this._fileUtils.writeDataToFile(toBytes(data), filePath);
        }
        else {
            throw new Error("Cocos JS hot update binary file write is unsupported in current runtime.");
        }
        if (!ok) {
            throw new Error(`Write Cocos JS hot update file failed: ${filePath}`);
        }
    }
    writeStringFile(filePath, content) {
        this.ensureDirectory(getPathDir(filePath));
        if (!this._fileUtils.writeStringToFile(content, filePath)) {
            throw new Error(`Write Cocos JS hot update file failed: ${filePath}`);
        }
    }
    ensureDirectory(dirPath) {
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
    async runWithConcurrency(items, concurrency, worker) {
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
    resolveLocalManifestPath() {
        return this.resolveFilePath(this._options.localManifestUrl);
    }
    writeDebugTrace(eventName, details) {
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
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] write debug trace failed", error);
        }
    }
    resolveFilePath(filePath) {
        try {
            return this._fileUtils.fullPathForFilename?.(filePath) || filePath;
        }
        catch {
            return filePath;
        }
    }
    resolveTempSlotRoot(versionId) {
        return `${this._versionStore.resolveSlotRoot(versionId).replace(/\/+$/, "")}${COCOS_TEMP_PACKAGE_SUFFIX$1}`;
    }
    async downloadText(url) {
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
    withCacheBuster(url) {
        if (this._options.requestCacheBust === false) {
            return url;
        }
        const separator = url.includes("?") ? "&" : "?";
        return `${url}${separator}_t=${this.now()}`;
    }
    normalizeReleaseGate(raw) {
        if (!isRecord$1(raw)) {
            return null;
        }
        const phase = typeof raw.phase === "string" ? raw.phase : "";
        if (!isHotUpdateReleasePhase$1(phase)) {
            return null;
        }
        return {
            allowDownloadOnActivate: typeof raw.allowDownloadOnActivate === "boolean"
                ? raw.allowDownloadOnActivate
                : undefined,
            appliesToVersionIds: normalizeStringList$1(raw.appliesToVersionIds),
            appliesToVersions: normalizeStringList$1(raw.appliesToVersions),
            id: typeof raw.id === "string" ? raw.id : undefined,
            once: typeof raw.once === "boolean" ? raw.once : undefined,
            phase,
            resumeDownload: typeof raw.resumeDownload === "boolean" ? raw.resumeDownload : undefined,
            targetVersion: typeof raw.targetVersion === "string" ? raw.targetVersion : undefined,
            targetVersionId: typeof raw.targetVersionId === "string" ? raw.targetVersionId : undefined
        };
    }
    createRollbackSearchPaths(version, currentSearchPaths) {
        const versionSearchPaths = this.createVersionSearchPathChain(version);
        const embeddedSearchPaths = this.filterEmbeddedSearchPaths(currentSearchPaths);
        return this.mergeSearchPaths(versionSearchPaths, embeddedSearchPaths);
    }
    createVersionSearchPathChain(version) {
        const versions = this._versionStore.listVersionsSync()
            .filter((candidate) => candidate.versionId === version.versionId
            || (candidate.createdAt < version.createdAt
                && candidate.status !== "broken"
                && candidate.health !== "broken"))
            .sort((left, right) => right.createdAt - left.createdAt);
        return this.mergeSearchPaths([...version.searchPaths], versions.flatMap((candidate) => candidate.searchPaths));
    }
    filterEmbeddedSearchPaths(searchPaths) {
        const managedSearchPathKeys = new Set(this._versionStore.listVersionsSync()
            .flatMap((version) => version.searchPaths)
            .map((searchPath) => this.normalizeSearchPathKey(searchPath)));
        return this.sanitizeSearchPaths(searchPaths)
            .filter((searchPath) => !managedSearchPathKeys.has(this.normalizeSearchPathKey(searchPath)));
    }
    sanitizeSearchPaths(searchPaths) {
        const sanitized = [];
        for (const searchPath of searchPaths) {
            const normalized = normalizePath(searchPath);
            if (!normalized || this.isTransientSearchPath(normalized) || sanitized.includes(normalized)) {
                continue;
            }
            sanitized.push(normalized);
        }
        return sanitized;
    }
    isTransientSearchPath(searchPath) {
        const normalized = normalizePath(searchPath).replace(/\/+$/, "");
        const rootPath = normalizePath(this._versionStore.rootPath).replace(/\/+$/, "");
        if (!normalized.startsWith(`${rootPath}/`)) {
            return false;
        }
        const relativePath = normalized.slice(rootPath.length + 1);
        return relativePath === "check-cache"
            || relativePath.startsWith("check-cache/")
            || relativePath.split("/").some((segment) => segment.endsWith(COCOS_TEMP_PACKAGE_SUFFIX$1));
    }
    normalizeSearchPathKey(searchPath) {
        return normalizePath(searchPath).replace(/\/+$/, "");
    }
    mergeSearchPaths(updateSearchPaths, currentSearchPaths) {
        const merged = [];
        for (const searchPath of [...updateSearchPaths, ...currentSearchPaths]) {
            if (searchPath && !merged.includes(searchPath)) {
                merged.push(searchPath);
            }
        }
        return merged;
    }
    writeBootSearchPaths(searchPaths) {
        try {
            sys.localStorage?.setItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY$1, JSON.stringify(this.sanitizeSearchPaths(searchPaths)));
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] write boot search paths failed", error);
        }
    }
    clearBootSearchPaths() {
        try {
            sys.localStorage?.removeItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY$1);
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] clear boot search paths failed", error);
        }
    }
    createUnsupportedCheckResult(localVersion) {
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
    isSupported() {
        return !!this._fileUtils && !!this._downloader && this.hasReliableBinaryFileIo();
    }
    hasReliableBinaryFileIo() {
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
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update][js] binary file IO probe failed", error);
            this._binaryFileIoSupported = false;
            return false;
        }
        finally {
            try {
                if (this._fileUtils.isFileExist(probePath)) {
                    this._fileUtils.removeFile(probePath);
                }
            }
            catch {
                // 探测文件清理失败不影响本次能力判定。
            }
        }
    }
    resolveMaxConcurrentTask() {
        const value = this._options.maxConcurrentTask ?? 4;
        return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
    }
    resolveTimeoutMs() {
        const value = this._options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        return Number.isFinite(value) && value > 0 ? value : DEFAULT_TIMEOUT_MS;
    }
    now() {
        return this._options.now?.() ?? Date.now();
    }
}
class DefaultCocosJsHotUpdateDownloader {
    _xhrDownloader = new XhrCocosJsHotUpdateDownloader();
    download(request) {
        if (request.responseType === "arraybuffer"
            && request.storagePath
            && this.canUseNativeDownloader()) {
            return this.downloadFileWithNativeDownloader(request);
        }
        return this._xhrDownloader.download(request);
    }
    canUseNativeDownloader() {
        const downloaderCtor = native?.Downloader;
        return !!sys.isNative && typeof downloaderCtor === "function";
    }
    downloadFileWithNativeDownloader(request) {
        const downloaderCtor = native?.Downloader;
        const storagePath = request.storagePath;
        if (!downloaderCtor || !storagePath) {
            return this._xhrDownloader.download(request);
        }
        return new Promise((resolve, reject) => {
            let settled = false;
            const settle = (handler) => {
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
                    settle(() => reject(new Error(`Native download failed: ${errorCode}/${errorCodeInternal} ${errorStr || ""} ${task.requestURL || request.url}`)));
                };
                downloader.createDownloadTask(request.url, storagePath, request.url);
            }
            catch (error) {
                settle(() => reject(error));
            }
        });
    }
}
class XhrCocosJsHotUpdateDownloader {
    download(request) {
        const XhrCtor = globalThis.XMLHttpRequest;
        if (typeof XhrCtor !== "function") {
            return Promise.reject(new Error("XMLHttpRequest is unavailable for Cocos JS hot update."));
        }
        return new Promise((resolve, reject) => {
            let xhr;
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
            }
            catch (error) {
                reject(error);
            }
        });
    }
}
function parseJsonObject(text, label) {
    let value;
    try {
        value = JSON.parse(text || "null");
    }
    catch (error) {
        throw new Error(`Parse ${label} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!isRecord$1(value)) {
        throw new Error(`${label} must be a JSON object.`);
    }
    return value;
}
function normalizeManifestAssetPath(value) {
    const normalized = normalizePath(value).replace(/^\/+/, "");
    if (!normalized || isAbsoluteSearchPath$1(normalized) || /^[a-zA-Z]:\//.test(normalized)) {
        throw new Error(`Invalid hot update asset path: ${value}`);
    }
    const decoded = safeDecodeUri(normalized);
    if (decoded.split("/").some((segment) => segment === "..")) {
        throw new Error(`Invalid hot update asset path: ${value}`);
    }
    return normalized;
}
function safeDecodeUri(value) {
    try {
        return decodeURIComponent(value);
    }
    catch {
        return value;
    }
}
function normalizeUrl(url) {
    return url.endsWith("/") ? url : `${url}/`;
}
function joinUrl$1(baseUrl, relativePath) {
    return `${normalizeUrl(baseUrl)}${relativePath.replace(/^\/+/, "")}`;
}
function ensureTrailingSlash(value) {
    return value.endsWith("/") ? value : `${value}/`;
}
function getPathDir(filePath) {
    const normalized = normalizePath(filePath);
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(0, index) : "";
}
function getPathBasename(filePath) {
    const normalized = normalizePath(filePath).replace(/\/+$/, "");
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(index + 1) : normalized;
}
function isAbsoluteSearchPath$1(path) {
    return path.startsWith("/")
        || path.startsWith("@")
        || /^https?:\/\//.test(path);
}
function isRecord$1(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function manifestUrlsEqual$1(left, right) {
    return normalizeManifestUrlForCompare$1(left) === normalizeManifestUrlForCompare$1(right);
}
function normalizeManifestUrlForCompare$1(value) {
    try {
        const parsed = new URL(value, "http://fl-framework.local");
        parsed.searchParams.delete("_t");
        parsed.hash = "";
        if (parsed.origin === "http://fl-framework.local") {
            return `${parsed.pathname}${parsed.search}`;
        }
        return parsed.toString();
    }
    catch {
        return value
            .replace(/([?&])_t=[^&]*&?/, (_match, prefix) => prefix === "?" ? "?" : "&")
            .replace(/[?&]$/, "");
    }
}
function isHotUpdateReleasePhase$1(value) {
    return value === "disabled"
        || value === "preload"
        || value === "activate"
        || value === "force_activate"
        || value === "rollback"
        || value === "rollback_to_embedded";
}
function normalizeStringList$1(value) {
    if (!Array.isArray(value)) {
        return undefined;
    }
    const result = value
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    return result.length > 0 ? result : undefined;
}
function defaultVersionCompare$1(localVersion, remoteVersion) {
    const left = splitVersion$1(localVersion);
    const right = splitVersion$1(remoteVersion);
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
function splitVersion$1(version) {
    return version
        .split(/[._-]/g)
        .map((part) => Number.parseInt(part, 10))
        .map((part) => Number.isFinite(part) ? part : 0);
}
function normalizeProgress$1(current, total) {
    if (total <= 0) {
        return current > 0 ? 1 : 0;
    }
    return Math.max(0, Math.min(1, current / total));
}
function safeGetAllResponseHeaders(xhr) {
    try {
        return xhr.getAllResponseHeaders?.() ?? "";
    }
    catch {
        return "";
    }
}
function toBytes(data) {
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
function utf8Encode(value) {
    const EncoderCtor = globalThis.TextEncoder;
    if (typeof EncoderCtor === "function") {
        return new EncoderCtor().encode(value);
    }
    const bytes = [];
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
        }
        else if (codePoint < 0x800) {
            bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
        }
        else if (codePoint < 0x10000) {
            bytes.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
        }
        else {
            bytes.push(0xf0 | (codePoint >> 18), 0x80 | ((codePoint >> 12) & 0x3f), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
        }
    }
    return new Uint8Array(bytes);
}
function bytesToUtf8String(bytes) {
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
const MD5_SHIFTS$1 = new Uint8Array([
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]);
const MD5_CONSTANTS$1 = Uint32Array.from({ length: 64 }, (_value, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) >>> 0);
const MD5_WORDS$1 = new Uint32Array(16);
function md5(input) {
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
    const words = MD5_WORDS$1;
    for (let offset = 0; offset < padded.length; offset += 64) {
        for (let index = 0; index < 16; index++) {
            words[index] = readUint32LE(padded, offset + (index << 2));
        }
        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;
        for (let index = 0; index < 64; index++) {
            let f;
            let g;
            if (index < 16) {
                f = (b & c) | (~b & d);
                g = index;
            }
            else if (index < 32) {
                f = (d & b) | (~d & c);
                g = (5 * index + 1) & 15;
            }
            else if (index < 48) {
                f = b ^ c ^ d;
                g = (3 * index + 5) & 15;
            }
            else {
                f = c ^ (b | ~d);
                g = (7 * index) & 15;
            }
            const temp = d;
            d = c;
            c = b;
            const sum = (a + f + MD5_CONSTANTS$1[index] + words[g]) >>> 0;
            b = (b + rotateLeft(sum, MD5_SHIFTS$1[index])) >>> 0;
            a = temp;
        }
        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }
    return `${toHexLittleEndian(a0)}${toHexLittleEndian(b0)}${toHexLittleEndian(c0)}${toHexLittleEndian(d0)}`;
}
function rotateLeft(value, shift) {
    return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}
function readUint32LE(bytes, offset) {
    return (bytes[offset]
        | (bytes[offset + 1] << 8)
        | (bytes[offset + 2] << 16)
        | (bytes[offset + 3] << 24)) >>> 0;
}
function writeUint32LE(bytes, offset, value) {
    bytes[offset] = value & 0xff;
    bytes[offset + 1] = (value >>> 8) & 0xff;
    bytes[offset + 2] = (value >>> 16) & 0xff;
    bytes[offset + 3] = (value >>> 24) & 0xff;
}
function toHexLittleEndian(value) {
    return [
        value & 0xff,
        (value >>> 8) & 0xff,
        (value >>> 16) & 0xff,
        (value >>> 24) & 0xff
    ].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function createCocosJsHotUpdateService(options) {
    const versionStore = new CocosHotUpdateFileVersionStore(options);
    const backend = new CocosJsHotUpdateBackend({
        ...options,
        versionStore
    });
    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
}

const COCOS_HOT_UPDATE_SEARCH_PATHS_KEY = "HotUpdateSearchPaths";
const COCOS_VERSION_MANIFEST_FILE_NAME = "version.manifest";
const COCOS_TEMP_PACKAGE_SUFFIX = "_temp";
const FL_RELEASE_GATE_FIELD = "flReleaseGate";
class CocosNativeHotUpdateBackend {
    _options;
    _versionStore;
    _manager = null;
    _lastCheckResult = null;
    constructor(options) {
        this._options = options;
        this._versionStore = options.versionStore;
    }
    async checkForUpdate(request) {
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
        return new Promise((resolve, reject) => {
            let settled = false;
            const settle = (runner) => {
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
                        .catch((error) => settle(() => reject(error)));
                    return;
                }
                if (code === native.EventAssetsManager.ALREADY_UP_TO_DATE) {
                    void this.createCheckResult(manager, event, false, request.localVersion, storagePath, versionManifestSnapshot)
                        .then((result) => {
                        this._lastCheckResult = result;
                        settle(() => resolve(result));
                    })
                        .catch((error) => settle(() => reject(error)));
                }
            });
            manager.checkUpdate();
        });
    }
    async downloadUpdate(request, reportProgress) {
        return this.runUpdate(request, reportProgress, false);
    }
    async resumeUpdate(request, reportProgress) {
        return this.runUpdate(request, reportProgress, true);
    }
    applyVersion(version, context) {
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
    rollbackToEmbedded(_context) {
        if (!this.isSupported()) {
            return;
        }
        const fileUtils = native.fileUtils;
        const activeSearchPathSet = new Set(this._versionStore.listVersionsSync()
            .flatMap((version) => version.searchPaths)
            .map((searchPath) => this.normalizeSearchPathKey(searchPath)));
        const nextSearchPaths = this.sanitizeSearchPaths(fileUtils.getSearchPaths())
            .filter((searchPath) => !activeSearchPathSet.has(this.normalizeSearchPathKey(searchPath)));
        fileUtils.setSearchPaths(nextSearchPaths);
        this.clearBootSearchPaths();
        fileUtils.purgeCachedEntries?.();
        FLLogger.info("[framework][cocos][hot-update] rollback to embedded search paths");
    }
    dispose() {
        this._manager?.setEventCallback(() => undefined);
        this._manager = null;
    }
    async runUpdate(request, reportProgress, resumeOnly) {
        if (!this.isSupported()) {
            throw new Error("Cocos native hot update is unsupported in current runtime.");
        }
        const versionId = request.versionId;
        const storagePath = this._versionStore.resolveSlotRoot(versionId);
        const manager = this.createManager(storagePath);
        this._manager = manager;
        return new Promise((resolve, reject) => {
            const failedAssets = new Set();
            const startedAt = this.now();
            let retryCount = 0;
            let settled = false;
            const settle = (runner) => {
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
            manager.update();
        });
    }
    createManager(storagePath) {
        const manager = new native.AssetsManager(this.resolveLocalManifestUrl(), storagePath, this._options.versionCompare ?? defaultVersionCompare);
        manager.setVersionCompareHandle(this._options.versionCompare ?? defaultVersionCompare);
        if (this._options.maxConcurrentTask && this._options.maxConcurrentTask > 0) {
            manager.setMaxConcurrentTask(this._options.maxConcurrentTask);
        }
        if (this._options.verifyAsset) {
            manager.setVerifyCallback((path, asset) => this._options.verifyAsset?.(path, toManifestAsset(asset)) ?? true);
        }
        return manager;
    }
    resolveLocalManifestUrl() {
        const localManifestUrl = this._options.localManifestUrl;
        const fileUtils = native.fileUtils;
        try {
            return fileUtils.fullPathForFilename?.(localManifestUrl) || localManifestUrl;
        }
        catch {
            return localManifestUrl;
        }
    }
    tryCheckVersionManifestGate(request, snapshot) {
        if (!snapshot || !this.shouldUseVersionManifestOnlyCheck(snapshot.releaseGate)) {
            return null;
        }
        const localVersion = this.readLocalManifestVersion() || request.localVersion || "";
        FLLogger.info(`[framework][cocos][hot-update] use version.manifest gate check: phase=${snapshot.releaseGate?.phase ?? "none"}, version=${snapshot.version ?? "-"}`);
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
    shouldUseVersionManifestOnlyCheck(gate) {
        return gate?.phase === "disabled"
            || gate?.phase === "rollback"
            || gate?.phase === "rollback_to_embedded";
    }
    readLocalManifestVersion() {
        const manifest = this.readLocalManifestJson();
        if (!isRecord(manifest)) {
            return "";
        }
        return typeof manifest.version === "string" ? manifest.version : "";
    }
    readProvidedVersionManifestSnapshot(expectedUrl) {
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
    resolveSnapshotRaw(snapshot) {
        if (isRecord(snapshot.raw)) {
            return snapshot.raw;
        }
        if (typeof snapshot.text === "string" && snapshot.text.length > 0) {
            try {
                return JSON.parse(snapshot.text);
            }
            catch {
                return null;
            }
        }
        return snapshot.raw;
    }
    async readRemoteVersionManifestSnapshot(remoteVersionUrl = this.resolveRemoteVersionManifestUrl()) {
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
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] read remote version.manifest before native check failed", error);
            return null;
        }
    }
    resolveRemoteVersionManifestUrl() {
        const manifest = this.readLocalManifestJson();
        if (!isRecord(manifest)) {
            return null;
        }
        return typeof manifest.remoteVersionUrl === "string" && manifest.remoteVersionUrl.length > 0
            ? manifest.remoteVersionUrl
            : null;
    }
    readLocalManifestJson() {
        if (!this.isSupported()) {
            return null;
        }
        const manifestPath = this.resolveLocalManifestUrl();
        if (!native.fileUtils.isFileExist(manifestPath)) {
            return null;
        }
        try {
            return JSON.parse(native.fileUtils.getStringFromFile(manifestPath) || "null");
        }
        catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update] read local manifest failed: ${manifestPath}`, error);
            return null;
        }
    }
    appendCacheBuster(url) {
        const separator = url.includes("?") ? "&" : "?";
        return `${url}${separator}_t=${this.now()}`;
    }
    downloadJson(url) {
        const XhrCtor = globalThis.XMLHttpRequest;
        if (typeof XhrCtor !== "function") {
            return Promise.resolve(null);
        }
        return new Promise((resolve, reject) => {
            let xhr;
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
                    }
                    catch (error) {
                        reject(error);
                    }
                };
                xhr.onerror = () => reject(new Error("Download version manifest network error."));
                xhr.ontimeout = () => reject(new Error("Download version manifest timeout."));
                xhr.onabort = () => reject(new Error("Download version manifest aborted."));
                xhr.send();
            }
            catch (error) {
                reject(error);
            }
        });
    }
    async createCheckResult(manager, event, hasUpdate, fallbackLocalVersion, storagePath, versionManifestSnapshot) {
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
        const manifestInfo = remoteVersion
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
    readReleaseGateFromVersionManifest(storagePath) {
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
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] read release gate from version.manifest failed", error);
            return null;
        }
    }
    resolveTempStoragePath(storagePath) {
        return `${normalizePath(storagePath).replace(/\/+$/, "")}${COCOS_TEMP_PACKAGE_SUFFIX}`;
    }
    clearCheckCacheStoragePath(storagePath) {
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
            }
            else if (native.fileUtils.isFileExist(normalizedStoragePath)) {
                native.fileUtils.removeFile(normalizedStoragePath);
            }
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] clear check cache failed", error);
        }
    }
    normalizeReleaseGate(raw) {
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
    createDownloadResult(manager, event, request, storagePath, failedAssets) {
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
    createProgress(event, retryCount, startedAt) {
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
    resolveSearchPaths(manifest, storagePath) {
        const manifestSearchPaths = safeManifestSearchPaths(manifest);
        const resolved = manifestSearchPaths.map((searchPath) => this.resolveSearchPath(searchPath, storagePath));
        if (resolved.length === 0) {
            resolved.push(normalizePath(storagePath));
        }
        return this.mergeSearchPaths(resolved, []);
    }
    resolveSearchPath(searchPath, storagePath) {
        const normalized = normalizePath(searchPath);
        if (isAbsoluteSearchPath(normalized)) {
            return normalized;
        }
        return joinPath(storagePath, normalized);
    }
    mergeSearchPaths(updateSearchPaths, currentSearchPaths) {
        const merged = [];
        for (const searchPath of [...updateSearchPaths, ...currentSearchPaths]) {
            if (searchPath && !merged.includes(searchPath)) {
                merged.push(searchPath);
            }
        }
        return merged;
    }
    createRollbackSearchPaths(version, currentSearchPaths) {
        const versionSearchPaths = this.createVersionSearchPathChain(version);
        const embeddedSearchPaths = this.filterEmbeddedSearchPaths(currentSearchPaths);
        return this.mergeSearchPaths(versionSearchPaths, embeddedSearchPaths);
    }
    createVersionSearchPathChain(version) {
        const versions = this._versionStore.listVersionsSync()
            .filter((candidate) => candidate.versionId === version.versionId
            || (candidate.createdAt < version.createdAt
                && candidate.status !== "broken"
                && candidate.health !== "broken"))
            .sort((left, right) => right.createdAt - left.createdAt);
        return this.mergeSearchPaths([...version.searchPaths], versions.flatMap((candidate) => candidate.searchPaths));
    }
    filterEmbeddedSearchPaths(searchPaths) {
        const managedSearchPathKeys = new Set(this._versionStore.listVersionsSync()
            .flatMap((version) => version.searchPaths)
            .map((searchPath) => this.normalizeSearchPathKey(searchPath)));
        return this.sanitizeSearchPaths(searchPaths)
            .filter((searchPath) => !managedSearchPathKeys.has(this.normalizeSearchPathKey(searchPath)));
    }
    sanitizeSearchPaths(searchPaths) {
        const sanitized = [];
        for (const searchPath of searchPaths) {
            const normalized = normalizePath(searchPath);
            if (!normalized || this.isTransientSearchPath(normalized) || sanitized.includes(normalized)) {
                continue;
            }
            sanitized.push(normalized);
        }
        return sanitized;
    }
    removeRuntimeSearchPath(searchPath) {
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
    isTransientSearchPath(searchPath) {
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
    normalizeSearchPathKey(searchPath) {
        return normalizePath(searchPath).replace(/\/+$/, "");
    }
    writeBootSearchPaths(searchPaths) {
        try {
            sys.localStorage?.setItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY, JSON.stringify(this.sanitizeSearchPaths(searchPaths)));
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] write boot search paths failed", error);
        }
    }
    clearBootSearchPaths() {
        try {
            sys.localStorage?.removeItem(COCOS_HOT_UPDATE_SEARCH_PATHS_KEY);
        }
        catch (error) {
            FLLogger.warn("[framework][cocos][hot-update] clear boot search paths failed", error);
        }
    }
    createUnsupportedCheckResult(localVersion) {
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
    createEventError(message, event) {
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
    readTotalBytes(event, manager) {
        return event.getTotalBytes() || manager.getTotalBytes() || 0;
    }
    readDownloadedBytes(event, manager) {
        return event.getDownloadedBytes() || manager.getDownloadedBytes() || 0;
    }
    readTotalFiles(event, manager) {
        return event.getTotalFiles() || manager.getTotalFiles() || 0;
    }
    readDownloadedFiles(event, manager) {
        return event.getDownloadedFiles() || manager.getDownloadedFiles() || 0;
    }
    isSupported() {
        return !!native?.AssetsManager && !!native?.fileUtils;
    }
    now() {
        return this._options.now?.() ?? Date.now();
    }
}
function defaultVersionCompare(localVersion, remoteVersion) {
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
function splitVersion(version) {
    return version
        .split(/[._-]/g)
        .map((part) => Number.parseInt(part, 10))
        .map((part) => Number.isFinite(part) ? part : 0);
}
function normalizeProgress(rawPercent, current, total) {
    if (Number.isFinite(rawPercent) && rawPercent > 0) {
        const normalized = rawPercent > 1 ? rawPercent / 100 : rawPercent;
        return clamp01(normalized);
    }
    if (total > 0) {
        return clamp01(current / total);
    }
    return 0;
}
function clamp01(value) {
    return Math.max(0, Math.min(1, value));
}
function safeManifestVersion(manifest) {
    try {
        return manifest?.getVersion?.() ?? "";
    }
    catch {
        return "";
    }
}
function safeManifestSearchPaths(manifest) {
    try {
        return manifest?.getSearchPaths?.() ? [...manifest.getSearchPaths()] : [];
    }
    catch {
        return [];
    }
}
function toManifestAsset(asset) {
    return {
        compressed: asset.compressed,
        downloadState: asset.downloadState,
        md5: asset.md5,
        path: asset.path,
        size: asset.size
    };
}
function isAbsoluteSearchPath(path) {
    return path.startsWith("/")
        || path.startsWith("@")
        || /^[a-zA-Z]:\//.test(path)
        || /^https?:\/\//.test(path);
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function manifestUrlsEqual(left, right) {
    return normalizeManifestUrlForCompare(left) === normalizeManifestUrlForCompare(right);
}
function normalizeManifestUrlForCompare(value) {
    try {
        const parsed = new URL(value, "http://fl-framework.local");
        parsed.searchParams.delete("_t");
        parsed.hash = "";
        if (parsed.origin === "http://fl-framework.local") {
            return `${parsed.pathname}${parsed.search}`;
        }
        return parsed.toString();
    }
    catch {
        return value
            .replace(/([?&])_t=[^&]*&?/, (_match, prefix) => prefix === "?" ? "?" : "&")
            .replace(/[?&]$/, "");
    }
}
function isHotUpdateReleasePhase(value) {
    return value === "disabled"
        || value === "preload"
        || value === "activate"
        || value === "force_activate"
        || value === "rollback"
        || value === "rollback_to_embedded";
}
function normalizeStringList(value) {
    if (!Array.isArray(value)) {
        return undefined;
    }
    const result = value
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    return result.length > 0 ? result : undefined;
}

function createCocosNativeHotUpdateService(options) {
    const versionStore = new CocosHotUpdateFileVersionStore(options);
    const backend = new CocosNativeHotUpdateBackend({
        ...options,
        versionStore
    });
    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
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
 * @Description: Cocos / 全量热更新按需子路径入口（包含框架热更服务与 Cocos Native / JS 双后端实现，物理隔离出小游戏首包）。
 */
/**
 * Cocos 热更新桥接函数门面。
 */
const cocosHotUpdateAdapter = {
    applyCocosHotUpdateSearchPaths,
    createCocosJsHotUpdateService,
    createCocosNativeHotUpdateService
};

export { CocosHotUpdateFileVersionStore, CocosJsHotUpdateBackend, CocosNativeHotUpdateBackend, FLHotUpdateService, FetchHotUpdateDownloader, HotUpdateSpeedTracker, InMemoryHotUpdateFileSystem, ManifestFileHotUpdateBackend, VirtualFileHotUpdateVersionStore, applyCocosHotUpdateSearchPaths, applyHotUpdateBootState, cocosHotUpdateAdapter, compareSemanticVersions, computeHotUpdateMd5Hex, createCocosJsHotUpdateService, createCocosNativeHotUpdateService, formatHotUpdateEta, formatHotUpdateSpeed, index as hotUpdate, joinHotUpdatePath, joinPath, normalizeHotUpdatePath, normalizePath, resolveCocosHotUpdateFileUtils, sanitizePathSegment };
