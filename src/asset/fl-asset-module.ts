import { Constructor } from "../base/data-struct/type";
import {
    hasRuntimeProfilerTraceSinks,
    recordRuntimeProfilerTimelineEvent,
    removeRuntimeProfilerResourceAttribution,
    upsertRuntimeProfilerResourceAttribution
} from "../base/fl-runtime-profiler-trace";
import { FLErrorCollector } from "../base/framework/core/fl-error-collector";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule, FLLowMemoryLevel } from "../base/framework/fl-framework-module";
import { FLBundleReleasePolicy } from "./enum/fl-bundle-release-policy";
import { FLLoadCompleteCallback } from "./enum/asset-type";
import { FLAssetRecordState } from "./enum/fl-asset-record-state";
import { IAssetLease } from "./interface/i-asset-lease";
import { IAssetDiagnosticsSnapshot } from "./interface/i-asset-diagnostics-snapshot";
import { IAssetDiagnosticsSnapshotOptions } from "./interface/i-asset-diagnostics-snapshot-options";
import {
    AssetBudgetMetric,
    AssetBudgetSeverity,
    AssetLowMemoryLevel,
    IAssetBudgetExceededItem,
    IAssetBudgetProfile,
    IAssetBudgetStatus,
    IAssetLowMemoryCleanupResult
} from "./interface/i-asset-budget";
import { IAssetDiagnosticsSummary } from "./interface/i-asset-diagnostics-summary";
import { IAssetDiagnosticsRetentionConfig } from "./interface/i-asset-diagnostics-retention-config";
import { IAssetRecordInfo } from "./interface/i-asset-record-info";
import { IAssetReleaseBackend } from "./interface/i-asset-release-backend";
import { IAssetScope } from "./interface/i-asset-scope";
import { IAssetScopeInfo } from "./interface/i-asset-scope-info";
import { IBundleRecordInfo } from "./interface/i-bundle-record-info";
import { IRuntimeAssetRegistrationOptions } from "./interface/i-runtime-asset-registration-options";
import { FLAssetHandle } from "./handle/fl-asset-handle";
import { IFLAssetModule } from "./i-fl-asset-module";
import { IFLLoadAssetAgentHelper } from "./i-fl-load-asset-agent-helper";
import { FLAssetLease } from "./runtime/fl-asset-lease";
import { FLAssetRecord } from "./runtime/fl-asset-record";
import { FLAssetScope } from "./runtime/fl-asset-scope";
import { FLBundleRecord } from "./runtime/fl-bundle-record";

type AssetCacheKind = "asset" | "prefab" | "bundle" | "remote" | "runtime";

type RuntimeDependencyBinding = {
    lease: IAssetLease<Object>;
    parentAssetKey: string;
    scope: IAssetScope;
};

class EmptyAssetReleaseBackend implements IAssetReleaseBackend {
    releaseAsset(_asset: Object): void {}
    releaseBundle(_bundleName: string, _bundle: Object): void {}
    retainAsset(_asset: Object): void {}
    retainBundle(_bundleName: string, _bundle: Object): void {}
}

/**
 * 框架资源模块。
 * 在原有加载与缓存能力之上，增加资源作用域、逻辑持有与 bundle 引用管理能力。
 */
export class FLAssetModule extends FLFrameworkModule implements IFLAssetModule {
    private _assetHelper: IFLLoadAssetAgentHelper | null = null;
    private _releaseBackend: IAssetReleaseBackend = new EmptyAssetReleaseBackend();
    private readonly _assetCache: Map<string, Object> = new Map();
    private readonly _assetAliasCache: Map<string, Object> = new Map();
    private readonly _assetAliasSourceMap: Map<string, Map<string, Object>> = new Map();
    private readonly _assetRecordMap: Map<string, FLAssetRecord> = new Map();
    private readonly _releasedHistoryMap: Map<string, FLAssetRecord> = new Map();
    private readonly _bundleRecordMap: Map<string, FLBundleRecord> = new Map();
    private readonly _assetScopeMap: Map<string, FLAssetScope> = new Map();
    private readonly _boundDisposeAssetScope: (scopeId: string) => boolean = (scopeId) => this.disposeAssetScope(scopeId);
    private readonly _assetObjectKeyMap: WeakMap<Object, Set<string>> = new WeakMap();
    private readonly _assetLeaseMap: Map<string, Set<FLAssetLease<any>>> = new Map();
    private readonly _assetDependencyMap: Map<string, RuntimeDependencyBinding> = new Map();
    private readonly _assetReleaseCallbackMap: Map<string, Set<() => void>> = new Map();
    private readonly _bundleReleasePolicyMap: Map<string, FLBundleReleasePolicy> = new Map();
    private readonly _bundleActiveAssetKeyMap: Map<string, Set<string>> = new Map();
    private _diagnosticsRetentionConfig: IAssetDiagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
    private _assetBudgetProfile: IAssetBudgetProfile | null = null;
    private _assetIdleReleaseSeconds = 0;
    private _bundleIdleReleaseSeconds = 0;
    private _assetIdleSweepIntervalSeconds = 1;
    private _bundleIdleSweepIntervalSeconds = 1;
    private _diagnosticsPruneIntervalSeconds = 1;
    private _assetIdleSweepIterator: IterableIterator<[string, FLAssetRecord]> | null = null;
    private _assetIdleSweepBatchSize = 128;
    private _nextAssetIdleSweepAt = 0;
    private _nextBundleIdleSweepAt = 0;
    private _nextDiagnosticsPruneAt = 0;
    private _defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
    private _nextScopeId = 1;
    private _lifecycleEpoch = 0;
    private _assetTypeTokenMap: WeakMap<Function, string> = new WeakMap();
    private readonly _assetTypeNameOwnerMap: Map<string, Function> = new Map();
    private _nextAssetTypeTokenId = 1;

    constructor() {
        super();
        this.priority = 95;
    }

    public override get diagnosticModuleId(): string {
        return "asset";
    }

    public override init(): void {
        this._lifecycleEpoch++;
        this._assetCache.clear();
        this._assetAliasCache.clear();
        this._assetAliasSourceMap.clear();
        this._assetRecordMap.clear();
        this._releasedHistoryMap.clear();
        this._bundleRecordMap.clear();
        this._assetScopeMap.clear();
        this._assetLeaseMap.clear();
        this._assetDependencyMap.clear();
        this._assetReleaseCallbackMap.clear();
        this._bundleReleasePolicyMap.clear();
        this._bundleActiveAssetKeyMap.clear();
        this._assetTypeTokenMap = new WeakMap();
        this._assetTypeNameOwnerMap.clear();
        this._nextAssetTypeTokenId = 1;
        this.resetAssetIdleSweepCursor();
        this._assetHelper = null;
        this._releaseBackend = new EmptyAssetReleaseBackend();
        this._diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
        this._assetBudgetProfile = null;
        this._assetIdleReleaseSeconds = 0;
        this._bundleIdleReleaseSeconds = 0;
        this._nextAssetIdleSweepAt = 0;
        this._nextBundleIdleSweepAt = 0;
        this._nextDiagnosticsPruneAt = 0;
        this._defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
        this._nextScopeId = 1;
    }

    public override destroy(): void {
        this._lifecycleEpoch++;
        const errorCollector = new FLErrorCollector();
        try {
            for (const scope of Array.from(this._assetScopeMap.values())) {
                errorCollector.run(() => scope.dispose());
            }

            errorCollector.run(() => this.flushDestroyReleases());

            for (const record of this._assetRecordMap.values()) {
                errorCollector.run(() => record.markReleased());
            }

            for (const assetKey of Array.from(this._assetDependencyMap.keys())) {
                errorCollector.run(() => this.cleanupRuntimeAssetBinding(assetKey));
            }
            for (const assetKey of Array.from(this._assetReleaseCallbackMap.keys())) {
                errorCollector.run(() => this.runAssetReleaseCallbacks(assetKey));
            }
        } finally {
            this._assetCache.clear();
            this._assetAliasCache.clear();
            this._assetAliasSourceMap.clear();
            this._assetRecordMap.clear();
            this._releasedHistoryMap.clear();
            this._bundleRecordMap.clear();
            this._assetScopeMap.clear();
            this._assetLeaseMap.clear();
            this._assetDependencyMap.clear();
            this._assetReleaseCallbackMap.clear();
            this._bundleReleasePolicyMap.clear();
            this._bundleActiveAssetKeyMap.clear();
            this._assetTypeTokenMap = new WeakMap();
            this._assetTypeNameOwnerMap.clear();
            this._nextAssetTypeTokenId = 1;
            this.resetAssetIdleSweepCursor();
            this._assetHelper = null;
            this._releaseBackend = new EmptyAssetReleaseBackend();
            this._diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
            this._assetBudgetProfile = null;
            this._assetIdleReleaseSeconds = 0;
            this._bundleIdleReleaseSeconds = 0;
            this._nextAssetIdleSweepAt = 0;
            this._nextBundleIdleSweepAt = 0;
            this._nextDiagnosticsPruneAt = 0;
            this._defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
        }

        errorCollector.throwIfAny();
    }

    /**
     * 判断当前资源模块是否已绑定资源加载辅助器。
     * @returns 已绑定时返回 `true`。
     */
    hasLoadAssetAgentHelper(): boolean {
        return this._assetHelper != null;
    }

    /**
     * 获取当前资源诊断历史保留配置。
     * @returns 当前诊断历史保留配置快照。
     */
    getDiagnosticsRetentionConfig(): IAssetDiagnosticsRetentionConfig {
        return this.cloneDiagnosticsRetentionConfig();
    }

    /**
     * 设置已释放历史记录保留秒数。
     * 传入 `null` 表示恢复为“无限制时间窗口”的兼容默认行为。
     * @param seconds 历史保留秒数。
     */
    setDiagnosticsReleasedHistoryRetentionSeconds(seconds: number | null): void {
        if (seconds != null && (!Number.isFinite(seconds) || seconds < 0)) {
            throw new FlFrameworkException("Diagnostics released history retention seconds is invalid.");
        }

        this._diagnosticsRetentionConfig = {
            ...this._diagnosticsRetentionConfig,
            releasedHistoryRetentionSeconds: seconds
        };
        this._nextDiagnosticsPruneAt = 0;
        this.pruneReleasedHistoryRecords();
    }

    /**
     * 设置已释放历史记录最大保留数量。
     * 传入 `null` 表示恢复为“无限制数量”的兼容默认行为。
     * @param count 最大历史记录数。
     */
    setDiagnosticsMaxReleasedHistoryCount(count: number | null): void {
        if (count != null && (!Number.isInteger(count) || count < 0)) {
            throw new FlFrameworkException("Diagnostics max released history count is invalid.");
        }

        this._diagnosticsRetentionConfig = {
            ...this._diagnosticsRetentionConfig,
            maxReleasedHistoryCount: count
        };
        this._nextDiagnosticsPruneAt = 0;
        this.pruneReleasedHistoryRecords();
    }

    /**
     * 设置默认诊断快照是否包含已释放历史记录。
     * @param include 是否默认包含 released history。
     */
    setDiagnosticsDefaultIncludeReleasedHistory(include: boolean): void {
        this._diagnosticsRetentionConfig = {
            ...this._diagnosticsRetentionConfig,
            defaultIncludeReleasedHistory: !!include
        };
    }

    setAssetBudgetProfile(profile: IAssetBudgetProfile | null): void {
        this._assetBudgetProfile = profile ? { ...profile } : null;
    }

    getAssetBudgetProfile(): IAssetBudgetProfile | null {
        return this._assetBudgetProfile ? { ...this._assetBudgetProfile } : null;
    }

    getAssetBudgetStatus(): IAssetBudgetStatus {
        const assetGraph = this.buildSnapshotAssetGraph(this.resolveDiagnosticsSnapshotOptions({ includeReleasedHistory: false }));
        const bundleGraph = this.buildSnapshotBundleGraph(assetGraph);
        const summary = this.buildDiagnosticsSummary(assetGraph, bundleGraph, this.dumpScopeInfos());
        return this.buildAssetBudgetStatus(summary);
    }

    runLowMemoryCleanup(level: AssetLowMemoryLevel = "warning"): IAssetLowMemoryCleanupResult {
        if (level !== "warning" && level !== "critical") {
            throw new FlFrameworkException("Low memory cleanup level is invalid.");
        }

        const before = this.getAssetBudgetStatus();
        const releasedAssetKeys: string[] = [];
        for (const [assetKey, record] of Array.from(this._assetRecordMap.entries())) {
            if (this.releaseIdleAssetRecord(assetKey, record)) {
                releasedAssetKeys.push(assetKey);
            }
        }

        const releasedBundleNames = this.releaseUnusedBundles(level === "critical");
        const after = this.getAssetBudgetStatus();
        recordRuntimeProfilerTimelineEvent({
            category: "asset",
            data: {
                afterSeverity: after.severity,
                beforeSeverity: before.severity,
                level,
                releasedAssetCount: releasedAssetKeys.length,
                releasedBundleCount: releasedBundleNames.length
            },
            name: "asset.low_memory.cleanup",
            ownerId: "asset-budget",
            ownerType: "asset",
            severity: after.severity === "critical" ? "error" : after.severity === "warning" ? "warning" : "info",
            source: "FLAssetModule",
            tags: ["asset", "budget", "low-memory"]
        });

        return {
            after,
            before,
            level,
            releasedAssetKeys,
            releasedBundleNames
        };
    }

    addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void {
        this._assetHelper = helper;
    }

    setLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void {
        this._assetHelper = helper;
    }

    setReleaseBackend(backend: IAssetReleaseBackend | null): void {
        this._releaseBackend = backend ?? new EmptyAssetReleaseBackend();
    }

    /**
     * 设置资源空闲释放窗口。
     * @param seconds 资源在无逻辑引用后保留于框架缓存中的秒数，`0` 表示关闭自动清理。
     */
    setAssetIdleReleaseSeconds(seconds: number): void {
        if (!Number.isFinite(seconds) || seconds < 0) {
            throw new FlFrameworkException("Asset idle release seconds is invalid.");
        }

        this._assetIdleReleaseSeconds = seconds;
        this._nextAssetIdleSweepAt = 0;
        this.resetAssetIdleSweepCursor();
        if (seconds <= 0) {
            for (const record of this._assetRecordMap.values()) {
                if (record.kind !== "bundle" && record.refCount <= 0 && record.asset && record.isBackendRetained) {
                    this._releaseBackend.releaseAsset(record.asset);
                    record.setBackendRetained(false);
                    this.upsertAssetProfilerAttribution(record);
                }
            }
        }
    }

    /**
     * 设置 bundle 空闲清理窗口。
     * @param seconds bundle 在无逻辑引用后保留于框架缓存中的秒数，`0` 表示关闭自动清理。
     */
    setBundleIdleReleaseSeconds(seconds: number): void {
        if (!Number.isFinite(seconds) || seconds < 0) {
            throw new FlFrameworkException("Bundle idle release seconds is invalid.");
        }

        this._bundleIdleReleaseSeconds = seconds;
        this._nextBundleIdleSweepAt = 0;
    }

    /**
     * 设置默认 bundle 释放策略。
     * @param policy 默认释放策略。
     */
    setDefaultBundleReleasePolicy(policy: FLBundleReleasePolicy): void {
        this._defaultBundleReleasePolicy = policy;
        for (const [bundleName, bundleRecord] of this._bundleRecordMap.entries()) {
            if (this.isResourcesBundleName(bundleName) || this._bundleReleasePolicyMap.has(bundleName)) {
                continue;
            }

            bundleRecord.setPolicy(this.resolveBundleReleasePolicy(bundleName));
        }
    }

    /**
     * 为指定 bundle 设置释放策略。
     * @param bundleName bundle 名称。
     * @param policy 释放策略。
     */
    setBundleReleasePolicy(bundleName: string, policy: FLBundleReleasePolicy): void {
        const normalizedBundleName = this.validateBundleName(bundleName);
        if (this.isResourcesBundleName(normalizedBundleName) && policy !== FLBundleReleasePolicy.Persistent) {
            throw new FlFrameworkException("Resources bundle policy must remain Persistent.");
        }

        if (!this.isResourcesBundleName(normalizedBundleName)) {
            this._bundleReleasePolicyMap.set(normalizedBundleName, policy);
        }

        const bundleRecord = this._bundleRecordMap.get(normalizedBundleName);
        if (bundleRecord) {
            bundleRecord.setPolicy(this.resolveBundleReleasePolicy(normalizedBundleName));
        }
    }

    /**
     * 获取指定 bundle 当前生效的释放策略。
     * @param bundleName bundle 名称。
     * @returns 当前生效的释放策略。
     */
    getBundleReleasePolicy(bundleName: string): FLBundleReleasePolicy {
        return this.resolveBundleReleasePolicy(this.validateBundleName(bundleName));
    }

    /**
     * 显式释放指定 bundle。
     * @param bundleName bundle 名称。
     * @param force 是否跳过策略限制。
     * @returns 是否成功触发释放。
     */
    releaseBundle(bundleName: string, force = false): boolean {
        const bundleRecord = this._bundleRecordMap.get(this.validateBundleName(bundleName));
        if (!bundleRecord) {
            return false;
        }

        return this.tryReleaseBundleRecord(bundleRecord, force);
    }

    /**
     * 显式释放当前未使用的 bundle。
     * @param force 是否跳过策略限制。
     * @returns 本次成功释放的 bundle 名称列表。
     */
    releaseUnusedBundles(force = false): string[] {
        const releasedBundleNames: string[] = [];
        for (const bundleRecord of Array.from(this._bundleRecordMap.values())) {
            if (!this.tryReleaseBundleRecord(bundleRecord, force)) {
                continue;
            }

            releasedBundleNames.push(bundleRecord.bundleName);
        }

        releasedBundleNames.sort();
        return releasedBundleNames;
    }

    public override onLowMemory(level: FLLowMemoryLevel): void {
        this.runLowMemoryCleanup(level);
    }

    public override update(_elapseSeconds: number, _realElapseSec: number): void {
        const retentionConfig = this._diagnosticsRetentionConfig;
        const hasRetentionRule = retentionConfig.releasedHistoryRetentionSeconds != null || retentionConfig.maxReleasedHistoryCount != null;
        if (this._assetIdleReleaseSeconds <= 0 && this._bundleIdleReleaseSeconds <= 0 && !hasRetentionRule) {
            return;
        }
        const now = Date.now();
        if (this.shouldRunTimedSweep(now, this._nextAssetIdleSweepAt, this._assetIdleReleaseSeconds)) {
            this._nextAssetIdleSweepAt = this.resolveNextSweepAt(now, this.resolveIdleSweepIntervalSeconds(this._assetIdleReleaseSeconds, this._assetIdleSweepIntervalSeconds));
            this.sweepIdleAssets(now);
        }
        if (this.shouldRunTimedSweep(now, this._nextBundleIdleSweepAt, this._bundleIdleReleaseSeconds)) {
            this._nextBundleIdleSweepAt = this.resolveNextSweepAt(now, this.resolveIdleSweepIntervalSeconds(this._bundleIdleReleaseSeconds, this._bundleIdleSweepIntervalSeconds));
            this.sweepIdleBundles(now);
        }
        if (this.shouldRunDiagnosticsPrune(now)) {
            this._nextDiagnosticsPruneAt = this.resolveNextSweepAt(now, this._diagnosticsPruneIntervalSeconds);
            this.pruneReleasedHistoryRecords(now);
        }
    }

    createAssetScope(name: string): IAssetScope {
        if (!name) {
            throw new FlFrameworkException("Asset scope name is invalid.");
        }

        const scopeId = `asset-scope-${this._nextScopeId++}`;
        const scope = new FLAssetScope(scopeId, name, this._boundDisposeAssetScope);
        this._assetScopeMap.set(scopeId, scope);
        return scope;
    }

    disposeAssetScope(scopeOrId: IAssetScope | string): boolean {
        const scopeId = this.resolveScopeId(scopeOrId);
        if (!scopeId) {
            return false;
        }

        const scope = this._assetScopeMap.get(scopeId);
        if (!scope) {
            return false;
        }

        scope.markDisposed();
        for (const assetKey of scope.ownedAssetKeys) {
            const record = this._assetRecordMap.get(assetKey);
            if (!record) {
                continue;
            }
            const releaseResult = record.releaseScope(scopeId);
            if (releaseResult.releasedCount <= 0) {
                continue;
            }

            this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
            this.releaseTrackedLeases(record.assetKey, scopeId);
        }
        scope.clearAssetKeys();

        this._assetScopeMap.delete(scopeId);
        return true;
    }

    getAsset(assetName: string): Object | null;
    getAsset<T>(assetName: string): T | null;
    getAsset(bundleName: string, assetName: string): Object | null;
    getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T | null;
    getAsset(assetNameOrBundleName: string, assetName?: string, assetType?: Constructor<any>): Object | null {
        if (!assetNameOrBundleName) {
            throw new FlFrameworkException("Asset name is invalid.");
        }

        if (assetName === undefined) {
            return this._assetAliasCache.get(assetNameOrBundleName) ?? null;
        }

        const scopedKey = this.createScopedAssetCacheKey(assetNameOrBundleName, assetName, assetType);
        return this._assetCache.get(scopedKey) ?? null;
    }

    retainLoadedAsset<T extends Object = Object>(assetOrKey: T | string, scopeOrId: IAssetScope | string): IAssetLease<T> | null {
        const scopeId = this.resolveScopeId(scopeOrId);
        if (!scopeId) {
            throw new FlFrameworkException("Asset scope is invalid.");
        }

        const scope = this._assetScopeMap.get(scopeId);
        if (!scope || scope.isDisposed) {
            throw new FlFrameworkException(`Asset scope ${scopeId} is invalid.`);
        }

        const record = this.resolveAssetRecord(assetOrKey);
        if (!record || !record.asset) {
            return null;
        }

        const retainResult = record.retain(scopeId);
        scope.addAssetKey(record.assetKey);
        this.afterRecordRetain(record, retainResult.refCountBefore, retainResult.refCountAfter);
        let lease: FLAssetLease<T>;
        lease = new FLAssetLease<T>(record.assetKey, record.asset as T, scopeId, () => this.releaseAsset(lease));
        this.registerTrackedLease(lease);
        return lease;
    }

    releaseAsset(assetOrLease: Object | string | IAssetLease, scopeOrId?: IAssetScope | string): boolean {
        if (assetOrLease instanceof FLAssetLease) {
            const record = this._assetRecordMap.get(assetOrLease.assetKey);
            if (!record) {
                return false;
            }

            const releaseResult = record.release(assetOrLease.scopeId);
            if (!releaseResult.released) {
                return false;
            }
            if (releaseResult.scopeExhausted) {
                this._assetScopeMap.get(assetOrLease.scopeId)?.removeAssetKey(record.assetKey);
            }

            this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
            this.unregisterTrackedLease(assetOrLease);
            assetOrLease.markReleased();
            return true;
        }

        const record = this.resolveAssetRecord(assetOrLease);
        if (!record) {
            return false;
        }

        const scopeId = scopeOrId ? this.resolveScopeId(scopeOrId) : this.tryResolveSingleOwnerScopeId(record);
        if (!scopeId) {
            return false;
        }

        const releaseResult = record.release(scopeId);
        if (!releaseResult.released) {
            return false;
        }
        if (releaseResult.scopeExhausted) {
            this._assetScopeMap.get(scopeId)?.removeAssetKey(record.assetKey);
        }

        this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
        this.releaseOneTrackedLease(record.assetKey, scopeId);
        return true;
    }

    getAssetRecordInfo(assetKey: string): IAssetRecordInfo | null {
        if (!assetKey) {
            throw new FlFrameworkException("Asset key is invalid.");
        }

        return this._assetRecordMap.get(assetKey)?.toInfo() ?? null;
    }

    getBundleRecordInfo(bundleName: string): IBundleRecordInfo | null {
        if (bundleName == null) {
            throw new FlFrameworkException("Bundle name is invalid.");
        }

        const bundleRecord = this._bundleRecordMap.get(bundleName);
        if (!bundleRecord) {
            return null;
        }

        return this.buildBundleRecordInfo(bundleRecord);
    }

    getScopeInfo(scopeId: string): IAssetScopeInfo | null {
        if (!scopeId) {
            throw new FlFrameworkException("Asset scope id is invalid.");
        }

        const scope = this._assetScopeMap.get(scopeId);
        if (!scope) {
            return null;
        }

        const assetKeys: string[] = [];
        for (const assetKey of scope.ownedAssetKeys) {
            const record = this._assetRecordMap.get(assetKey);
            if (record && record.hasOwnerScope(scopeId)) {
                assetKeys.push(assetKey);
            }
        }

        assetKeys.sort();
        return {
            assetKeys,
            id: scope.id,
            isDisposed: scope.isDisposed,
            name: scope.name
        };
    }

    dumpAssetGraph(): IAssetRecordInfo[] {
        return Array.from(this._assetRecordMap.values())
            .map((record) => record.toInfo())
            .sort((a, b) => a.assetKey.localeCompare(b.assetKey));
    }

    dumpBundleGraph(): IBundleRecordInfo[] {
        return Array.from(this._bundleRecordMap.values())
            .map((record) => this.buildBundleRecordInfo(record))
            .sort((a, b) => a.bundleName.localeCompare(b.bundleName));
    }

    dumpDiagnosticsSnapshot(options?: IAssetDiagnosticsSnapshotOptions): IAssetDiagnosticsSnapshot {
        const snapshotOptions = this.resolveDiagnosticsSnapshotOptions(options);
        const assetGraph = this.buildSnapshotAssetGraph(snapshotOptions);
        const bundleGraph = this.buildSnapshotBundleGraph(assetGraph);
        const scopeInfos = this.dumpScopeInfos();
        const historySummary = snapshotOptions.includeHistorySummary ? this.buildDiagnosticsHistorySummary() : null;
        const backendRetainedIdleAssetKeys = assetGraph
            .filter((item) => item.isBackendRetained && item.refCount <= 0)
            .map((item) => item.assetKey)
            .sort((a, b) => a.localeCompare(b));
        const unloadBlockedBundleNames = bundleGraph
            .filter((item) => !!item.bundle && !item.isUnloadable)
            .map((item) => item.bundleName)
            .sort((a, b) => a.localeCompare(b));
        const rawSummary = this.buildDiagnosticsSummary(assetGraph, bundleGraph, scopeInfos);
        const budgetStatus = this.buildAssetBudgetStatus(rawSummary);
        const summary: IAssetDiagnosticsSummary = {
            ...rawSummary,
            budgetSeverity: budgetStatus.severity
        };

        return {
            assetGraph,
            backendRetainedIdleAssetKeys,
            budgetStatus,
            bundleGraph,
            historySummary,
            retentionConfig: this.cloneDiagnosticsRetentionConfig(),
            scopeInfos,
            summary,
            unloadBlockedBundleNames
        };
    }

    /**
     * 注册运行时动态创建的资源对象。
     * 用于把 remote 派生资源、运行时生成资源接入 framework ownership 管理。
     * @param assetName 运行时资源逻辑名称。
     * @param runtimeAsset 运行时资源对象。
     * @param options 运行时资源注册参数。
     * @returns 注册后的资源记录 key。
     */
    registerRuntimeAsset<T extends Object = Object>(assetName: string, runtimeAsset: T, options?: IRuntimeAssetRegistrationOptions<T>): string {
        if (!assetName) {
            throw new FlFrameworkException("Runtime asset name is invalid.");
        }
        if (!runtimeAsset) {
            throw new FlFrameworkException("Runtime asset is invalid.");
        }

        const assetType = options?.assetType;
        const typeToken = this.resolveAssetTypeToken(assetType);
        const primaryKey = this.createAssetCacheKey("runtime", "", assetName, assetType);
        const scopedKey = this.createScopedAssetCacheKey("", assetName, assetType);
        const existingRecord = this._assetRecordMap.get(primaryKey);
        if (existingRecord?.asset && existingRecord.asset !== runtimeAsset) {
            this.runAssetReleaseCallbacks(primaryKey);
        }

        this._assetCache.set(primaryKey, runtimeAsset);
        this._assetCache.set(scopedKey, runtimeAsset);
        this.setAliasSource(assetName, scopedKey, runtimeAsset);
        this.bindAssetRecord(primaryKey, "", assetName, "runtime", typeToken, runtimeAsset);
        this.bindRuntimeAssetParent(primaryKey, options?.parentAssetOrKey ?? null);
        this.bindRuntimeAssetReleaseCallback(primaryKey, options?.onReleased ?? null);
        this.traceAssetCached(primaryKey, "asset.runtime.registered");
        return primaryKey;
    }

    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper!.loadAsset(bundleName, assetName, assetType, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("asset", bundleName, assetName, handle, assetType);
            }
            loadAssetCallback?.(handle);
        });
    }

    async loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>> {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        const handle = await this._assetHelper!.loadAssetAsync(bundleName, assetName, assetType);
        if (epoch === this._lifecycleEpoch) {
            this.cacheLoadedHandleAsset("asset", bundleName, assetName, handle, assetType);
        }
        return handle;
    }

    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper!.loadRemote(url, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("remote", "", url, handle);
            }
            loadAssetCallback?.(handle);
        }, ext);
    }

    async loadRemoteAsync<T>(url: string, ext?: Object): Promise<T> {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        const asset = await this._assetHelper!.loadRemoteAsync<T>(url, ext);
        if (epoch === this._lifecycleEpoch && asset != null) {
            this.cacheLoadedAsset("remote", "", url, asset as Object);
        }
        return asset;
    }

    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper!.loadPrefab(bundleName, assetName, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("prefab", bundleName, assetName, handle);
            }
            loadAssetCallback?.(handle);
        });
    }

    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle> {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        return this._assetHelper!.loadPrefabAsync(bundleName, assetName).then((handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("prefab", bundleName, assetName, handle);
            }
            return handle;
        });
    }

    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper!.loadBundle(bundleName, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("bundle", "", bundleName, handle);
            }
            loadAssetCallback?.(handle);
        });
    }

    async loadBundleAsync<T>(bundleName: string): Promise<T> {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        const bundle = await this._assetHelper!.loadBundleAsync<T>(bundleName);
        if (epoch === this._lifecycleEpoch && bundle != null) {
            this.cacheLoadedAsset("bundle", "", bundleName, bundle as Object);
        }
        return bundle;
    }

    private checkAssetHelperValid(): void {
        if (!this._assetHelper) {
            throw new FlFrameworkException("Asset helper is invalid.");
        }
    }

    private cacheLoadedHandleAsset(kind: AssetCacheKind, bundleName: string, assetName: string, handle: FLAssetHandle<any> | null | undefined, assetType?: Constructor<any>): void {
        if (!handle?.isSucceed || handle.asset == null) {
            return;
        }

        this.cacheLoadedAsset(kind, bundleName, assetName, handle.asset, assetType);
    }

    private cacheLoadedAsset(kind: AssetCacheKind, bundleName: string, assetName: string, asset: Object | null | undefined, assetType?: Constructor<any>): void {
        if (!assetName) {
            return;
        }

        const primaryKey = this.createAssetCacheKey(kind, bundleName, assetName, assetType);
        const scopedKey = this.createScopedAssetCacheKey(bundleName, assetName, assetType);
        if (asset == null) {
            this._assetCache.delete(primaryKey);
            this._assetCache.delete(scopedKey);
            this.removeAliasSource(assetName, scopedKey);

            const record = this._assetRecordMap.get(primaryKey);
            if (record && record.refCount <= 0) {
                if (record.asset && record.isBackendRetained) {
                    this._releaseBackend.releaseAsset(record.asset);
                    record.setBackendRetained(false);
                }
                if (record.asset) {
                    this.unregisterAssetObjectKey(record.asset, record.assetKey);
                }
                this.removeBundleActiveAssetKey(record);
                record.updateAsset(null);
                this.trackReleasedHistoryTransition(record);
                this.removeAssetProfilerAttribution(record.assetKey);
                this.traceAssetEvent("asset.unloaded", record, "info");
                this.cleanupReleasedAssetRecord(record.assetKey, record);
            }
            return;
        }

        this._assetCache.set(primaryKey, asset);
        this._assetCache.set(scopedKey, asset);
        this.setAliasSource(assetName, scopedKey, asset);

        const recordBundleName = kind === "bundle" ? assetName : bundleName;
        this.bindAssetRecord(primaryKey, recordBundleName, assetName, kind, this.resolveAssetTypeToken(assetType), asset);
        this.traceAssetCached(primaryKey, kind === "bundle" ? "asset.bundle.loaded" : "asset.loaded");
    }

    private bindAssetRecord(assetKey: string, bundleName: string, assetName: string, kind: AssetCacheKind, typeName: string, asset: Object): void {
        let record = this._assetRecordMap.get(assetKey);
        if (!record) {
            record = new FLAssetRecord(assetKey, bundleName || "", assetName, kind, typeName, asset);
            this._assetRecordMap.set(assetKey, record);
        } else {
            const previousAsset = record.asset;
            if (previousAsset && previousAsset !== asset) {
                this.unregisterAssetObjectKey(previousAsset, assetKey);
            }
            if (previousAsset && previousAsset !== asset && record.isBackendRetained) {
                this._releaseBackend.releaseAsset(previousAsset);
                this._releaseBackend.retainAsset(asset);
            }
            record.updateAsset(asset);
            this.trackReleasedHistoryTransition(record);
        }

        this.registerAssetObjectKey(asset, assetKey);
        this.addBundleActiveAssetKey(record);
        this.ensureBundleRecord(bundleName, kind === "bundle" ? asset : null, assetKey);
    }

    private bindRuntimeAssetParent(assetKey: string, parentAssetOrKey: Object | string | null): void {
        const record = this._assetRecordMap.get(assetKey);
        if (!record) {
            return;
        }

        this.cleanupRuntimeAssetBinding(assetKey);
        if (!parentAssetOrKey) {
            record.setParentAssetKeys([]);
            return;
        }

        const scope = this.createAssetScope(`runtime-parent:${assetKey}`);
        const lease = this.retainLoadedAsset(parentAssetOrKey, scope);
        if (!lease) {
            scope.dispose();
            throw new FlFrameworkException(`Runtime asset parent dependency is invalid, asset key ${assetKey}.`);
        }

        this._assetDependencyMap.set(assetKey, {
            lease: lease as IAssetLease<Object>,
            parentAssetKey: lease.assetKey,
            scope
        });
        record.setParentAssetKeys([lease.assetKey]);
    }

    private bindRuntimeAssetReleaseCallback(assetKey: string, callback: (() => void) | null): void {
        this._assetReleaseCallbackMap.delete(assetKey);
        if (!callback) {
            return;
        }

        this._assetReleaseCallbackMap.set(assetKey, new Set([callback]));
    }

    private ensureBundleRecord(bundleName: string, bundleAsset: Object | null, assetKey: string): void {
        const normalizedBundleName = bundleName || "";
        let bundleRecord = this._bundleRecordMap.get(normalizedBundleName);
        if (!bundleRecord) {
            bundleRecord = new FLBundleRecord(
                normalizedBundleName,
                bundleAsset,
                this.resolveBundleReleasePolicy(normalizedBundleName)
            );
            this._bundleRecordMap.set(normalizedBundleName, bundleRecord);
        } else if (bundleAsset) {
            bundleRecord.updateBundle(bundleAsset);
        }

        bundleRecord.setPolicy(this.resolveBundleReleasePolicy(normalizedBundleName));
        bundleRecord.addAssetKey(assetKey);
        if (bundleRecord.refCount > 0 && bundleRecord.bundle && !bundleRecord.isBackendRetained) {
            this._releaseBackend.retainBundle(bundleRecord.bundleName, bundleRecord.bundle);
            bundleRecord.setBackendRetained(true);
        }
    }

    private afterRecordRetain(record: FLAssetRecord, refCountBefore: number, refCountAfter: number): void {
        if (refCountAfter > 0 && record.asset && !record.isBackendRetained) {
            this._releaseBackend.retainAsset(record.asset);
            record.setBackendRetained(true);
        }

        if (refCountBefore === 0 && refCountAfter > 0 && record.asset) {
            const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
            if (bundleRecord) {
                bundleRecord.retain();
                if (bundleRecord.refCount > 0 && bundleRecord.bundle && !bundleRecord.isBackendRetained) {
                    this._releaseBackend.retainBundle(bundleRecord.bundleName, bundleRecord.bundle);
                    bundleRecord.setBackendRetained(true);
                }
            }
        }

        this.upsertAssetProfilerAttribution(record);
        this.traceAssetEvent("asset.retained", record, "info", {
            refCountAfter,
            refCountBefore
        });
    }

    private afterRecordRelease(record: FLAssetRecord, refCountBefore: number, refCountAfter: number): void {
        if (refCountBefore > 0 && refCountAfter === 0 && record.asset) {
            if (this._assetIdleReleaseSeconds <= 0 && record.isBackendRetained) {
                this._releaseBackend.releaseAsset(record.asset);
                record.setBackendRetained(false);
            }
            const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
            if (bundleRecord) {
                bundleRecord.release();
            }
        }

        this.upsertAssetProfilerAttribution(record);
        this.traceAssetEvent("asset.released", record, "info", {
            refCountAfter,
            refCountBefore
        });

        if (refCountAfter <= 0 && record.state === FLAssetRecordState.Idle && !record.asset) {
            record.markReleased();
            this.trackReleasedHistoryTransition(record);
            this.cleanupReleasedAssetRecord(record.assetKey, record);
        }
    }

    private resolveAssetRecord(assetOrKey: Object | string): FLAssetRecord | null {
        if (typeof assetOrKey === "string") {
            return this._assetRecordMap.get(assetOrKey) ?? null;
        }

        const keySet = this._assetObjectKeyMap.get(assetOrKey);
        if (!keySet || keySet.size <= 0) {
            return null;
        }

        for (const assetKey of Array.from(keySet.values())) {
            const record = this._assetRecordMap.get(assetKey);
            if (record?.asset === assetOrKey) {
                return record;
            }

            keySet.delete(assetKey);
        }

        return null;
    }

    private resolveScopeId(scopeOrId: IAssetScope | string): string | null {
        if (!scopeOrId) {
            return null;
        }

        if (typeof scopeOrId === "string") {
            return scopeOrId;
        }

        return scopeOrId.id ?? null;
    }

    private tryResolveSingleOwnerScopeId(record: FLAssetRecord): string | null {
        return record.singleOwnerScopeId;
    }

    private registerAssetObjectKey(asset: Object, assetKey: string): void {
        let keySet = this._assetObjectKeyMap.get(asset);
        if (!keySet) {
            keySet = new Set<string>();
            this._assetObjectKeyMap.set(asset, keySet);
        }

        keySet.add(assetKey);
    }

    private unregisterAssetObjectKey(asset: Object, assetKey: string): void {
        const keySet = this._assetObjectKeyMap.get(asset);
        if (!keySet) {
            return;
        }

        keySet.delete(assetKey);
    }

    private resolveAssetTypeToken(assetType?: Constructor<any>): string {
        if (!assetType) {
            return "";
        }

        const cachedToken = this._assetTypeTokenMap.get(assetType);
        if (cachedToken !== undefined) {
            return cachedToken;
        }

        const rawName = assetType.name || "";
        let token: string;
        if (!rawName) {
            token = `AnonymousType#${this._nextAssetTypeTokenId++}`;
        } else {
            const existingOwner = this._assetTypeNameOwnerMap.get(rawName);
            if (!existingOwner || existingOwner === assetType) {
                this._assetTypeNameOwnerMap.set(rawName, assetType);
                token = rawName;
            } else {
                token = `${rawName}#${this._nextAssetTypeTokenId++}`;
            }
        }

        this._assetTypeTokenMap.set(assetType, token);
        return token;
    }

    private createAssetCacheKey(kind: AssetCacheKind, bundleName: string, assetName: string, assetType?: Constructor<any>): string {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = this.resolveAssetTypeToken(assetType);
        return `${kind}:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }

    private createScopedAssetCacheKey(bundleName: string, assetName: string, assetType?: Constructor<any>): string {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = this.resolveAssetTypeToken(assetType);
        return `scope:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }

    private setAliasSource(assetName: string, sourceKey: string, asset: Object): void {
        let sourceMap = this._assetAliasSourceMap.get(assetName);
        if (!sourceMap) {
            sourceMap = new Map<string, Object>();
            this._assetAliasSourceMap.set(assetName, sourceMap);
        }

        sourceMap.set(sourceKey, asset);
        this.refreshAliasCache(assetName);
    }

    private removeAliasSource(assetName: string, sourceKey: string): void {
        const sourceMap = this._assetAliasSourceMap.get(assetName);
        if (!sourceMap) {
            this._assetAliasCache.delete(assetName);
            return;
        }

        sourceMap.delete(sourceKey);
        if (sourceMap.size === 0) {
            this._assetAliasSourceMap.delete(assetName);
        }

        this.refreshAliasCache(assetName);
    }

    private refreshAliasCache(assetName: string): void {
        const sourceMap = this._assetAliasSourceMap.get(assetName);
        if (!sourceMap || sourceMap.size === 0) {
            this._assetAliasCache.delete(assetName);
            return;
        }

        if (sourceMap.size === 1) {
            this._assetAliasCache.set(assetName, sourceMap.values().next().value);
            return;
        }

        this._assetAliasCache.delete(assetName);
    }

    private createLeaseMapKey(assetKey: string, scopeId: string): string {
        return `${assetKey}@@${scopeId}`;
    }

    private registerTrackedLease(lease: FLAssetLease<any>): void {
        const leaseKey = this.createLeaseMapKey(lease.assetKey, lease.scopeId);
        let leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet) {
            leaseSet = new Set<FLAssetLease<any>>();
            this._assetLeaseMap.set(leaseKey, leaseSet);
        }

        leaseSet.add(lease);
    }

    private unregisterTrackedLease(lease: FLAssetLease<any>): void {
        const leaseKey = this.createLeaseMapKey(lease.assetKey, lease.scopeId);
        const leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet) {
            return;
        }

        leaseSet.delete(lease);
        if (leaseSet.size === 0) {
            this._assetLeaseMap.delete(leaseKey);
        }
    }

    private releaseOneTrackedLease(assetKey: string, scopeId: string): void {
        const leaseKey = this.createLeaseMapKey(assetKey, scopeId);
        const leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet || leaseSet.size === 0) {
            return;
        }

        const lease = leaseSet.values().next().value as FLAssetLease<any> | undefined;
        if (!lease) {
            return;
        }

        lease.markReleased();
        this.unregisterTrackedLease(lease);
    }

    private releaseTrackedLeases(assetKey: string, scopeId: string): void {
        const leaseKey = this.createLeaseMapKey(assetKey, scopeId);
        const leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet || leaseSet.size === 0) {
            return;
        }

        for (const lease of Array.from(leaseSet.values())) {
            lease.markReleased();
            this.unregisterTrackedLease(lease);
        }
    }

    private cleanupReleasedAssetRecord(assetKey: string, record: FLAssetRecord): void {
        if (record.asset || record.refCount > 0) {
            return;
        }

        this.removeAssetProfilerAttribution(assetKey);
        this.traceAssetEvent("asset.record.released", record, "info");
        this.cleanupRuntimeAssetBinding(assetKey);
        this.runAssetReleaseCallbacks(assetKey);
        this.pruneReleasedHistoryRecords();
    }

    private cleanupRuntimeAssetBinding(assetKey: string): void {
        const binding = this._assetDependencyMap.get(assetKey);
        if (!binding) {
            return;
        }

        this._assetDependencyMap.delete(assetKey);
        binding.scope.dispose();

        const record = this._assetRecordMap.get(assetKey);
        record?.setParentAssetKeys([]);
    }

    private runAssetReleaseCallbacks(assetKey: string): void {
        const callbacks = this._assetReleaseCallbackMap.get(assetKey);
        if (!callbacks || callbacks.size === 0) {
            return;
        }

        this._assetReleaseCallbackMap.delete(assetKey);
        for (const callback of Array.from(callbacks.values())) {
            callback();
        }
    }

    private flushDestroyReleases(): void {
        for (const record of this._assetRecordMap.values()) {
            if (record.kind === "bundle" || !record.asset || !record.isBackendRetained) {
                continue;
            }

            this._releaseBackend.releaseAsset(record.asset);
            record.setBackendRetained(false);
        }

        for (const bundleRecord of this._bundleRecordMap.values()) {
            if (!bundleRecord.bundle) {
                continue;
            }

            this.performBundleRelease(bundleRecord);
        }
    }

    private sweepIdleAssets(now: number): void {
        if (this._assetIdleReleaseSeconds <= 0) {
            this.resetAssetIdleSweepCursor();
            return;
        }

        if (!this._assetIdleSweepIterator) {
            this._assetIdleSweepIterator = this._assetRecordMap.entries();
        }

        const idleWindowMs = this._assetIdleReleaseSeconds * 1000;
        let scannedCount = 0;
        while (scannedCount < this._assetIdleSweepBatchSize) {
            const nextRecord = this._assetIdleSweepIterator.next();
            if (nextRecord.done) {
                this.resetAssetIdleSweepCursor();
                break;
            }

            scannedCount++;
            const [assetKey, record] = nextRecord.value;
            if (this._assetRecordMap.get(assetKey) !== record) {
                continue;
            }

            if (record.kind === "bundle" || record.refCount > 0 || !record.asset) {
                continue;
            }

            if (now - record.lastAccessTime < idleWindowMs) {
                continue;
            }

            this.releaseIdleAssetRecord(assetKey, record);
        }
    }

    private releaseIdleAssetRecord(assetKey: string, record: FLAssetRecord): boolean {
        if (record.kind === "bundle" || record.refCount > 0 || !record.asset) {
            return false;
        }

        const asset = record.asset;
        const scopedKey = this.createScopedAssetCacheKeyByTypeName(record.bundleName, record.assetName, record.typeName);
        if (record.isBackendRetained) {
            this._releaseBackend.releaseAsset(asset);
            record.setBackendRetained(false);
        }
        this.unregisterAssetObjectKey(asset, assetKey);
        this._assetCache.delete(assetKey);
        this._assetCache.delete(scopedKey);
        this.removeAliasSource(record.assetName, scopedKey);
        this.removeBundleActiveAssetKey(record);
        record.updateAsset(null);
        this.trackReleasedHistoryTransition(record);
        this.removeAssetProfilerAttribution(assetKey);
        this.traceAssetEvent("asset.unloaded", record, "info", {
            reason: "idle-or-low-memory"
        });
        this.cleanupReleasedAssetRecord(assetKey, record);
        return true;
    }

    private sweepIdleBundles(now: number): void {
        if (this._bundleIdleReleaseSeconds <= 0) {
            return;
        }

        const idleWindowMs = this._bundleIdleReleaseSeconds * 1000;
        for (const bundleRecord of Array.from(this._bundleRecordMap.values())) {
            if (!bundleRecord.canAutoRelease()) {
                continue;
            }

            if (this.hasActiveNonBundleAssets(bundleRecord.bundleName)) {
                continue;
            }

            if (now - bundleRecord.lastAccessTime < idleWindowMs) {
                continue;
            }

            this.performBundleRelease(bundleRecord);
        }
    }

    private tryReleaseBundleRecord(bundleRecord: FLBundleRecord, force = false): boolean {
        if (!bundleRecord.canManualRelease(force)) {
            return false;
        }

        if (this.hasActiveNonBundleAssets(bundleRecord.bundleName)) {
            return false;
        }

        this.performBundleRelease(bundleRecord);
        return true;
    }

    private performBundleRelease(bundleRecord: FLBundleRecord): void {
        if (!bundleRecord.bundle) {
            return;
        }

        const bundleAssetKey = this.createAssetCacheKey("bundle", "", bundleRecord.bundleName);
        const scopedKey = this.createScopedAssetCacheKeyByTypeName("", bundleRecord.bundleName, "");
        this._assetCache.delete(bundleAssetKey);
        this._assetCache.delete(scopedKey);
        this.removeAliasSource(bundleRecord.bundleName, scopedKey);
        const bundleRecordInfo = this._assetRecordMap.get(bundleAssetKey);
        if (bundleRecordInfo?.asset) {
            this.unregisterAssetObjectKey(bundleRecordInfo.asset, bundleAssetKey);
            bundleRecordInfo.updateAsset(null);
            this.trackReleasedHistoryTransition(bundleRecordInfo);
        }
        this._releaseBackend.releaseBundle(bundleRecord.bundleName, bundleRecord.bundle);
        bundleRecord.clearBundle();
        this.removeAssetProfilerAttribution(bundleAssetKey);
        if (hasRuntimeProfilerTraceSinks()) {
            recordRuntimeProfilerTimelineEvent({
                category: "asset",
                data: {
                    bundleName: bundleRecord.bundleName
                },
                name: "asset.bundle.released",
                ownerId: bundleRecord.bundleName,
                ownerType: "bundle",
                source: "FLAssetModule",
                tags: ["asset", "bundle"]
            });
        }
    }

    private traceAssetCached(assetKey: string, eventName: string): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        const record = this._assetRecordMap.get(assetKey);
        if (!record) {
            return;
        }

        this.upsertAssetProfilerAttribution(record);
        this.traceAssetEvent(eventName, record, "info");
    }

    private upsertAssetProfilerAttribution(record: FLAssetRecord): void {
        if (!record.asset || !hasRuntimeProfilerTraceSinks()) {
            return;
        }

        upsertRuntimeProfilerResourceAttribution({
            data: {
                assetKey: record.assetKey,
                assetName: record.assetName,
                bundleName: record.bundleName,
                isBackendRetained: record.isBackendRetained,
                state: record.state,
                typeName: record.typeName
            },
            dependencies: record.parentAssetKeys,
            id: this.createAssetProfilerAttributionId(record.assetKey),
            kind: record.kind,
            key: record.assetKey,
            ownerId: record.bundleName || record.kind,
            ownerName: record.assetName,
            ownerType: "asset-cache",
            refCount: record.refCount,
            source: "FLAssetModule",
            tags: ["asset", record.kind]
        });
    }

    private removeAssetProfilerAttribution(assetKey: string): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        removeRuntimeProfilerResourceAttribution(this.createAssetProfilerAttributionId(assetKey));
    }

    private traceAssetEvent(
        name: string,
        record: FLAssetRecord,
        severity: "info" | "warning" | "error" = "info",
        data?: Readonly<Record<string, unknown>>
    ): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "asset",
            data: {
                assetKey: record.assetKey,
                assetName: record.assetName,
                bundleName: record.bundleName,
                kind: record.kind,
                refCount: record.refCount,
                state: record.state,
                typeName: record.typeName,
                ...data
            },
            name,
            ownerId: record.assetKey,
            ownerType: "asset",
            severity,
            source: "FLAssetModule",
            tags: ["asset", record.kind]
        });
    }

    private createAssetProfilerAttributionId(assetKey: string): string {
        return `fl-asset:${assetKey}`;
    }

    private validateBundleName(bundleName: string): string {
        if (!bundleName) {
            throw new FlFrameworkException("Bundle name is invalid.");
        }

        return bundleName;
    }

    private resolveBundleReleasePolicy(bundleName: string): FLBundleReleasePolicy {
        if (this.isResourcesBundleName(bundleName)) {
            return FLBundleReleasePolicy.Persistent;
        }

        return this._bundleReleasePolicyMap.get(bundleName) ?? this._defaultBundleReleasePolicy;
    }

    private isResourcesBundleName(bundleName: string): boolean {
        return bundleName === "resources";
    }

    private buildBundleRecordInfo(bundleRecord: FLBundleRecord, visibleAssetKeyMap?: Map<string, IAssetRecordInfo>): IBundleRecordInfo {
        const activeAssetKeys: string[] = [];
        const assetKeys: string[] = [];
        const retainedAssetKeys: string[] = [];

        for (const record of this._assetRecordMap.values()) {
            if (record.bundleName !== bundleRecord.bundleName) {
                continue;
            }

            if (visibleAssetKeyMap && !visibleAssetKeyMap.has(record.assetKey)) {
                continue;
            }

            assetKeys.push(record.assetKey);

            if (record.asset) {
                activeAssetKeys.push(record.assetKey);
            }
            if (record.refCount > 0) {
                retainedAssetKeys.push(record.assetKey);
            }
        }

        activeAssetKeys.sort();
        assetKeys.sort();
        retainedAssetKeys.sort();
        return bundleRecord.toInfo(
            activeAssetKeys,
            assetKeys,
            retainedAssetKeys,
            bundleRecord.canManualRelease(false) && !this.hasActiveNonBundleAssets(bundleRecord.bundleName)
        );
    }

    private dumpScopeInfos(): IAssetScopeInfo[] {
        return Array.from(this._assetScopeMap.values())
            .map((scope) => this.getScopeInfo(scope.id))
            .filter((scopeInfo): scopeInfo is IAssetScopeInfo => !!scopeInfo)
            .sort((a, b) => a.id.localeCompare(b.id));
    }

    private cloneDiagnosticsRetentionConfig(): IAssetDiagnosticsRetentionConfig {
        return {
            defaultIncludeReleasedHistory: this._diagnosticsRetentionConfig.defaultIncludeReleasedHistory,
            maxReleasedHistoryCount: this._diagnosticsRetentionConfig.maxReleasedHistoryCount,
            releasedHistoryRetentionSeconds: this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds
        };
    }

    private resolveDiagnosticsSnapshotOptions(options?: IAssetDiagnosticsSnapshotOptions): Required<IAssetDiagnosticsSnapshotOptions> {
        const activeOnly = options?.activeOnly ?? false;
        return {
            activeOnly,
            includeHistorySummary: options?.includeHistorySummary ?? true,
            includeReleasedHistory: activeOnly ? false : (options?.includeReleasedHistory ?? this._diagnosticsRetentionConfig.defaultIncludeReleasedHistory)
        };
    }

    private buildSnapshotAssetGraph(options: Required<IAssetDiagnosticsSnapshotOptions>): IAssetRecordInfo[] {
        return this.dumpAssetGraph().filter((item) => {
            if (options.activeOnly) {
                return !item.isHistoryRecord;
            }

            if (!options.includeReleasedHistory) {
                return !item.isHistoryRecord;
            }

            return true;
        });
    }

    private buildSnapshotBundleGraph(assetGraph: IAssetRecordInfo[]): IBundleRecordInfo[] {
        const visibleAssetKeyMap = new Map<string, IAssetRecordInfo>();
        for (const item of assetGraph) {
            visibleAssetKeyMap.set(item.assetKey, item);
        }

        return Array.from(this._bundleRecordMap.values())
            .map((record) => this.buildBundleRecordInfo(record, visibleAssetKeyMap))
            .sort((a, b) => a.bundleName.localeCompare(b.bundleName));
    }

    private buildDiagnosticsSummary(
        assetGraph: IAssetRecordInfo[],
        bundleGraph: IBundleRecordInfo[],
        scopeInfos: IAssetScopeInfo[]
    ): IAssetDiagnosticsSummary {
        const backendRetainedIdleAssetCount = assetGraph.filter((item) => item.isBackendRetained && item.refCount <= 0).length;
        return {
            activeAssetCount: assetGraph.filter((item) => !!item.asset).length,
            assetCount: assetGraph.length,
            backendRetainedAssetCount: assetGraph.filter((item) => item.isBackendRetained).length,
            backendRetainedIdleAssetCount,
            budgetSeverity: "ok",
            bundleCount: bundleGraph.length,
            currentRecordCount: assetGraph.filter((item) => !item.isHistoryRecord).length,
            historyRecordCount: assetGraph.filter((item) => item.isHistoryRecord).length,
            idleAssetCount: assetGraph.filter((item) => item.refCount <= 0).length,
            loadedBundleCount: bundleGraph.filter((item) => !!item.bundle).length,
            retainedAssetCount: assetGraph.filter((item) => item.refCount > 0).length,
            scopeCount: scopeInfos.length,
            unloadableBundleCount: bundleGraph.filter((item) => item.isUnloadable).length
        };
    }

    private buildAssetBudgetStatus(summary: IAssetDiagnosticsSummary): IAssetBudgetStatus {
        const profile = this.getAssetBudgetProfile();
        if (!profile) {
            return {
                capturedAt: Date.now(),
                exceeded: [],
                profile: null,
                severity: "ok"
            };
        }

        const exceeded: IAssetBudgetExceededItem[] = [];
        this.collectBudgetExceeded(exceeded, "activeAssetCount", summary.activeAssetCount, profile.maxActiveAssetCount);
        this.collectBudgetExceeded(exceeded, "retainedAssetCount", summary.retainedAssetCount, profile.maxRetainedAssetCount);
        this.collectBudgetExceeded(exceeded, "idleAssetCount", summary.idleAssetCount, profile.maxIdleAssetCount);
        this.collectBudgetExceeded(exceeded, "backendRetainedIdleAssetCount", summary.backendRetainedIdleAssetCount, profile.maxBackendRetainedIdleAssetCount);
        this.collectBudgetExceeded(exceeded, "bundleCount", summary.bundleCount, profile.maxBundleCount);
        this.collectBudgetExceeded(exceeded, "loadedBundleCount", summary.loadedBundleCount, profile.maxLoadedBundleCount);
        this.collectBudgetExceeded(exceeded, "scopeCount", summary.scopeCount, profile.maxScopeCount);

        return {
            capturedAt: Date.now(),
            exceeded,
            profile,
            severity: this.resolveBudgetSeverity(exceeded)
        };
    }

    private collectBudgetExceeded(
        outList: IAssetBudgetExceededItem[],
        metric: AssetBudgetMetric,
        value: number,
        limit?: number
    ): void {
        if (limit == null) {
            return;
        }

        if (!Number.isFinite(limit) || limit < 0) {
            throw new FlFrameworkException(`Asset budget limit for ${metric} is invalid.`);
        }

        if (value <= limit) {
            return;
        }

        const severity: AssetBudgetSeverity = limit > 0 && value >= limit * 1.25 ? "critical" : "warning";
        outList.push({
            limit,
            message: `${metric} ${value} exceeds budget ${limit}.`,
            metric,
            severity,
            value
        });
    }

    private resolveBudgetSeverity(exceeded: IAssetBudgetExceededItem[]): AssetBudgetSeverity {
        if (exceeded.some((item) => item.severity === "critical")) {
            return "critical";
        }

        if (exceeded.some((item) => item.severity === "warning")) {
            return "warning";
        }

        return "ok";
    }

    private buildDiagnosticsHistorySummary(): { newestReleasedAt: number | null; oldestReleasedAt: number | null; recordCount: number } {
        if (this._releasedHistoryMap.size <= 0) {
            return {
                newestReleasedAt: null,
                oldestReleasedAt: null,
                recordCount: 0
            };
        }

        let oldestReleasedAt: number | null = null;
        let newestReleasedAt: number | null = null;
        let recordCount = 0;
        for (const record of this._releasedHistoryMap.values()) {
            if (!record.isHistoryRecord) {
                continue;
            }
            recordCount++;
            const releasedAt = record.releasedAt;
            if (releasedAt != null) {
                if (oldestReleasedAt === null || releasedAt < oldestReleasedAt) {
                    oldestReleasedAt = releasedAt;
                }
                if (newestReleasedAt === null || releasedAt > newestReleasedAt) {
                    newestReleasedAt = releasedAt;
                }
            }
        }
        if (recordCount <= 0) {
            return {
                newestReleasedAt: null,
                oldestReleasedAt: null,
                recordCount: 0
            };
        }

        return {
            newestReleasedAt,
            oldestReleasedAt,
            recordCount
        };
    }

    private static createDefaultDiagnosticsRetentionConfig(): IAssetDiagnosticsRetentionConfig {
        return {
            defaultIncludeReleasedHistory: true,
            maxReleasedHistoryCount: null,
            releasedHistoryRetentionSeconds: null
        };
    }

    private createScopedAssetCacheKeyByTypeName(bundleName: string, assetName: string, typeName: string): string {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        return `scope:${normalizedBundleName}:${normalizedAssetName}:${typeName || ""}`;
    }

    private hasActiveNonBundleAssets(bundleName: string): boolean {
        return (this._bundleActiveAssetKeyMap.get(bundleName)?.size ?? 0) > 0;
    }

    private addBundleActiveAssetKey(record: FLAssetRecord): void {
        if (!record.bundleName || record.kind === "bundle" || !record.asset) {
            return;
        }

        let activeAssetKeys = this._bundleActiveAssetKeyMap.get(record.bundleName);
        if (!activeAssetKeys) {
            activeAssetKeys = new Set<string>();
            this._bundleActiveAssetKeyMap.set(record.bundleName, activeAssetKeys);
        }
        activeAssetKeys.add(record.assetKey);
    }

    private removeBundleActiveAssetKey(record: FLAssetRecord): void {
        if (!record.bundleName || record.kind === "bundle") {
            return;
        }

        const activeAssetKeys = this._bundleActiveAssetKeyMap.get(record.bundleName);
        if (!activeAssetKeys) {
            return;
        }

        activeAssetKeys.delete(record.assetKey);
        if (activeAssetKeys.size === 0) {
            this._bundleActiveAssetKeyMap.delete(record.bundleName);
        }
    }

    private trackReleasedHistoryTransition(record: FLAssetRecord): void {
        if (record.isHistoryRecord) {
            this._releasedHistoryMap.delete(record.assetKey);
            this._releasedHistoryMap.set(record.assetKey, record);
        } else {
            this._releasedHistoryMap.delete(record.assetKey);
        }
    }

    private pruneReleasedHistoryRecords(now?: number): void {
        const retentionSeconds = this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds;
        const maxReleasedHistoryCount = this._diagnosticsRetentionConfig.maxReleasedHistoryCount;
        const hasWindow = retentionSeconds != null && retentionSeconds >= 0;
        const hasMaxCount = maxReleasedHistoryCount != null && maxReleasedHistoryCount >= 0;
        if (!hasWindow && !hasMaxCount) {
            return;
        }
        if (this._releasedHistoryMap.size === 0) {
            return;
        }
        if (hasWindow) {
            this.pruneReleasedHistoryByRetentionWindow(now ?? Date.now());
        }
        if (hasMaxCount) {
            this.pruneReleasedHistoryByMaxCount();
        }
    }

    private resetAssetIdleSweepCursor(): void {
        this._assetIdleSweepIterator = null;
    }

    private shouldRunTimedSweep(now: number, nextSweepAt: number, idleReleaseSeconds: number): boolean {
        return idleReleaseSeconds > 0 && (nextSweepAt <= 0 || now >= nextSweepAt);
    }

    private shouldRunDiagnosticsPrune(now: number): boolean {
        const retentionConfig = this._diagnosticsRetentionConfig;
        const hasRetentionRule = retentionConfig.releasedHistoryRetentionSeconds != null || retentionConfig.maxReleasedHistoryCount != null;
        return hasRetentionRule && this._releasedHistoryMap.size > 0 && (this._nextDiagnosticsPruneAt <= 0 || now >= this._nextDiagnosticsPruneAt);
    }

    private resolveNextSweepAt(now: number, intervalSeconds: number): number {
        return now + Math.max(intervalSeconds, 0) * 1000;
    }

    private resolveIdleSweepIntervalSeconds(idleReleaseSeconds: number, defaultIntervalSeconds: number): number {
        return Math.min(idleReleaseSeconds, defaultIntervalSeconds);
    }

    private pruneReleasedHistoryByRetentionWindow(now: number): void {
        const retentionSeconds = this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds;
        if (retentionSeconds == null || retentionSeconds < 0 || this._releasedHistoryMap.size === 0) {
            return;
        }

        const retentionWindowMs = retentionSeconds * 1000;
        for (const record of this._releasedHistoryMap.values()) {
            if (!record.isHistoryRecord || record.asset || record.refCount > 0) {
                this._releasedHistoryMap.delete(record.assetKey);
                continue;
            }
            if (record.releasedAt == null) {
                continue;
            }
            if (now - record.releasedAt < retentionWindowMs) {
                break;
            }
            this.removeReleasedHistoryRecord(record);
        }
    }

    private pruneReleasedHistoryByMaxCount(): void {
        const maxReleasedHistoryCount = this._diagnosticsRetentionConfig.maxReleasedHistoryCount;
        if (maxReleasedHistoryCount == null || maxReleasedHistoryCount < 0) {
            return;
        }
        if (this._releasedHistoryMap.size <= maxReleasedHistoryCount) {
            return;
        }
        if (maxReleasedHistoryCount === 0) {
            for (const record of Array.from(this._releasedHistoryMap.values())) {
                this.removeReleasedHistoryRecord(record);
            }
            return;
        }

        while (this._releasedHistoryMap.size > maxReleasedHistoryCount) {
            const iter = this._releasedHistoryMap.values();
            const firstResult = iter.next();
            if (firstResult.done) {
                break;
            }
            let oldest = firstResult.value;
            if (!oldest.isHistoryRecord || oldest.asset || oldest.refCount > 0) {
                this._releasedHistoryMap.delete(oldest.assetKey);
                continue;
            }
            const oldestTime = oldest.releasedAt ?? 0;
            // Tie-break identical-millisecond records lexicographically for deterministic eviction.
            let nextResult = iter.next();
            while (!nextResult.done) {
                const candidate = nextResult.value;
                const candidateTime = candidate.releasedAt ?? 0;
                if (candidateTime > oldestTime) {
                    break;
                }
                if (candidate.isHistoryRecord && !candidate.asset && candidate.refCount <= 0) {
                    if (candidateTime < oldestTime || candidate.assetKey.localeCompare(oldest.assetKey) < 0) {
                        oldest = candidate;
                    }
                }
                nextResult = iter.next();
            }
            this.removeReleasedHistoryRecord(oldest);
        }
    }

    private removeReleasedHistoryRecord(record: FLAssetRecord): void {
        this._releasedHistoryMap.delete(record.assetKey);
        if (!record.isHistoryRecord || record.asset || record.refCount > 0) {
            return;
        }

        this._assetRecordMap.delete(record.assetKey);
        const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
        bundleRecord?.removeAssetKey(record.assetKey);
    }
}
