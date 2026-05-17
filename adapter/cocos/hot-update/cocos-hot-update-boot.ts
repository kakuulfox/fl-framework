import { FLLogger, hotUpdate } from "../../../src/fl-framework-core";
import {
    CocosHotUpdateBootOptions,
    CocosHotUpdateBootResult
} from "./cocos-hot-update-types";
import {
    CocosHotUpdateFileVersionStore,
    resolveCocosHotUpdateFileUtils
} from "./cocos-hot-update-version-store";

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

    const nextSearchPaths = mergeSearchPaths([...stateToApply.searchPaths], fileUtils.getSearchPaths());
    fileUtils.setSearchPaths(nextSearchPaths);
    fileUtils.purgeCachedEntries?.();
    FLLogger.info(`[framework][cocos][hot-update] applied search paths: ${stateToApply.activeVersionId}`);
    return {
        activeVersionId: stateToApply.activeVersionId,
        applied: true,
        rolledBack: rollbackResult.rolledBack,
        searchPaths: [...stateToApply.searchPaths]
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
        return { rolledBack: true, state: null };
    }

    const previousVersion = store.readVersionSync(activeState.previousVersionId);
    if (!previousVersion || !isBootRollbackTargetUsable(previousVersion)) {
        store.clearActiveStateSync();
        markActiveVersionBroken(store, activeState.activeVersionId);
        return { rolledBack: true, state: null };
    }

    const nextState: hotUpdate.HotUpdateActiveState = {
        activeVersionId: previousVersion.versionId,
        activatedAt: Date.now(),
        pendingHealthBoots: 0,
        previousVersionId: activeState.activeVersionId,
        requiresHealthCheck: true,
        searchPaths: [...previousVersion.searchPaths]
    };
    store.writeActiveStateSync(nextState);
    store.writeVersionSync({
        ...previousVersion,
        activatedAt: nextState.activatedAt,
        health: "pending",
        lastUsedAt: nextState.activatedAt,
        status: "active"
    });
    markActiveVersionBroken(store, activeState.activeVersionId);

    return { rolledBack: true, state: nextState };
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
