import { FLLogger } from "../../../src/base/fl-logger";
import type * as hotUpdate from "../../../src/hot-update/index";
import {
    CocosHotUpdateBootOptions,
    CocosHotUpdateBootResult
} from "./cocos-hot-update-types";
import {
    CocosHotUpdateFileVersionStore,
    normalizePath,
    resolveCocosHotUpdateFileUtils
} from "./cocos-hot-update-version-store";

const COCOS_TEMP_PACKAGE_SUFFIX = "_temp";

export function applyCocosHotUpdateSearchPaths(options: CocosHotUpdateBootOptions): CocosHotUpdateBootResult {
    let store: CocosHotUpdateFileVersionStore;
    try {
        store = new CocosHotUpdateFileVersionStore(options);
    } catch (error) {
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

function tryAutoRollback(
    store: CocosHotUpdateFileVersionStore,
    activeState: hotUpdate.HotUpdateActiveState,
    options: CocosHotUpdateBootOptions
): { rolledBack: boolean; state: hotUpdate.HotUpdateActiveState | null } {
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
    const nextState: hotUpdate.HotUpdateActiveState = {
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

function findPreviousUsableVersionId(
    store: CocosHotUpdateFileVersionStore,
    targetVersion: hotUpdate.HotUpdateVersionInfo,
    brokenVersionId: string | null
): string | null {
    const candidate = store.listVersionsSync()
        .filter((version) =>
            version.versionId !== targetVersion.versionId
            && version.versionId !== brokenVersionId
            && isBootRollbackTargetUsable(version)
            && version.createdAt <= targetVersion.createdAt
        )
        .sort((left, right) => right.createdAt - left.createdAt)[0];
    return candidate?.versionId ?? null;
}

function isBootRollbackTargetUsable(version: hotUpdate.HotUpdateVersionInfo): boolean {
    return version.status !== "broken"
        && version.health !== "broken"
        && version.searchPaths.length > 0;
}

function markActiveVersionBroken(store: CocosHotUpdateFileVersionStore, versionId: string | null): void {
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

function createVersionSearchPathChain(
    store: CocosHotUpdateFileVersionStore,
    version: hotUpdate.HotUpdateVersionInfo
): string[] {
    const versions = store.listVersionsSync()
        .filter((candidate) => candidate.versionId === version.versionId
            || (candidate.createdAt < version.createdAt
                && candidate.status !== "broken"
                && candidate.health !== "broken"))
        .sort((left, right) => right.createdAt - left.createdAt);
    return mergeSearchPaths([...version.searchPaths], versions.flatMap((candidate) => candidate.searchPaths));
}

function filterEmbeddedSearchPaths(
    store: CocosHotUpdateFileVersionStore,
    searchPaths: readonly string[]
): string[] {
    const managedSearchPathKeys = new Set(
        store.listVersionsSync()
            .flatMap((version) => version.searchPaths)
            .map(normalizeSearchPathKey)
    );
    return sanitizeSearchPaths(store, searchPaths)
        .filter((searchPath) => !managedSearchPathKeys.has(normalizeSearchPathKey(searchPath)));
}

function sanitizeSearchPaths(
    store: CocosHotUpdateFileVersionStore,
    searchPaths: readonly string[]
): string[] {
    const sanitized: string[] = [];
    for (const searchPath of searchPaths) {
        const normalized = normalizePath(searchPath);
        if (!normalized || isTransientSearchPath(store, normalized) || sanitized.includes(normalized)) {
            continue;
        }

        sanitized.push(normalized);
    }

    return sanitized;
}

function isTransientSearchPath(store: CocosHotUpdateFileVersionStore, searchPath: string): boolean {
    const normalized = normalizePath(searchPath).replace(/\/+$/, "");
    const rootPath = normalizePath(store.rootPath).replace(/\/+$/, "");
    if (!normalized.startsWith(`${rootPath}/`)) {
        return false;
    }

    const relativePath = normalized.slice(rootPath.length + 1);
    return relativePath === "check-cache"
        || relativePath.startsWith("check-cache/")
        || relativePath.split("/").some((segment) => segment.endsWith(COCOS_TEMP_PACKAGE_SUFFIX));
}

function normalizeSearchPathKey(searchPath: string): string {
    return normalizePath(searchPath).replace(/\/+$/, "");
}

function mergeSearchPaths(updateSearchPaths: string[], currentSearchPaths: string[]): string[] {
    const merged: string[] = [];
    for (const searchPath of [...updateSearchPaths, ...currentSearchPaths]) {
        if (searchPath && !merged.includes(searchPath)) {
            merged.push(searchPath);
        }
    }

    return merged;
}

function formatError(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }

    return String(error);
}
