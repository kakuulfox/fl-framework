import { FLLogger, FlFrameworkException, recordRuntimeProfilerTimelineEvent } from './fl-framework.mjs';
import { native, sys } from 'cc';

const ACTIVE_FILE_NAME = "active.json";
const HISTORY_FILE_NAME = "history.json";
const SLOTS_DIR_NAME = "slots";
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
        return joinPath(this._rootPath, SLOTS_DIR_NAME);
    }
    get activeStatePath() {
        return joinPath(this._rootPath, ACTIVE_FILE_NAME);
    }
    get historyPath() {
        return joinPath(this._rootPath, HISTORY_FILE_NAME);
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
        this.traceProgress(progress);
        for (const handler of Array.from(this._progressHandlers)) {
            handler(progress);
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
                url: joinUrl(packageUrl, assetId)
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
function joinUrl(baseUrl, relativePath) {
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
const MD5_SHIFTS = new Uint8Array([
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]);
const MD5_CONSTANTS = Uint32Array.from({ length: 64 }, (_value, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) >>> 0);
const MD5_WORDS = new Uint32Array(16);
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

var index = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLHotUpdateService: FLHotUpdateService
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

export { CocosHotUpdateFileVersionStore, CocosJsHotUpdateBackend, CocosNativeHotUpdateBackend, FLHotUpdateService, applyCocosHotUpdateSearchPaths, cocosHotUpdateAdapter, createCocosJsHotUpdateService, createCocosNativeHotUpdateService, index as hotUpdate, joinPath, normalizePath, resolveCocosHotUpdateFileUtils, sanitizePathSegment };
