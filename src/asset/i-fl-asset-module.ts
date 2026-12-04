import { Constructor } from "../base/data-struct/type";
import { FLBundleReleasePolicy } from "./enum/fl-bundle-release-policy";
import { FLLoadCompleteCallback } from "./enum/asset-type";
import { FLAssetHandle } from "./handle/fl-asset-handle";
import { IAssetDiagnosticsSnapshotOptions } from "./interface/i-asset-diagnostics-snapshot-options";
import { IAssetDiagnosticsSnapshot } from "./interface/i-asset-diagnostics-snapshot";
import { IAssetDiagnosticsRetentionConfig } from "./interface/i-asset-diagnostics-retention-config";
import { IAssetLease } from "./interface/i-asset-lease";
import { IAssetRecordInfo } from "./interface/i-asset-record-info";
import { IAssetReleaseBackend } from "./interface/i-asset-release-backend";
import { IAssetScope } from "./interface/i-asset-scope";
import { IAssetScopeInfo } from "./interface/i-asset-scope-info";
import { IBundleRecordInfo } from "./interface/i-bundle-record-info";
import { IRuntimeAssetRegistrationOptions } from "./interface/i-runtime-asset-registration-options";
import { AssetLowMemoryLevel, IAssetBudgetProfile, IAssetBudgetStatus, IAssetLowMemoryCleanupResult } from "./interface/i-asset-budget";
import { IFLLoadAssetAgentHelper } from "./i-fl-load-asset-agent-helper";

/**
 * 资源模块接口。
 * 负责资源加载、缓存查询、作用域持有与释放治理。
 */
export interface IFLAssetModule {
    /**
     * 判断当前资源模块是否已绑定资源加载辅助器。
     * 适配层可据此确认资源模块是否已经完成宿主装配。
     * @returns 已绑定时返回 `true`。
     */
    hasLoadAssetAgentHelper(): boolean;

    /**
     * 获取当前资源诊断历史保留配置。
     * @returns 当前诊断历史保留配置快照。
     */
    getDiagnosticsRetentionConfig(): IAssetDiagnosticsRetentionConfig;

    /**
     * 设置已释放历史记录保留秒数。
     * 传入 `null` 表示恢复为“无限制时间窗口”的兼容默认行为。
     * @param seconds 历史保留秒数。
     */
    setDiagnosticsReleasedHistoryRetentionSeconds(seconds: number | null): void;

    /**
     * 设置已释放历史记录最大保留数量。
     * 传入 `null` 表示恢复为“无限制数量”的兼容默认行为。
     * @param count 最大历史记录数。
     */
    setDiagnosticsMaxReleasedHistoryCount(count: number | null): void;

    /**
     * 设置默认诊断快照是否包含已释放历史记录。
     * @param include 是否默认包含 released history。
     */
    setDiagnosticsDefaultIncludeReleasedHistory(include: boolean): void;

    /**
     * 设置当前资源预算档位。
     * 传入 `null` 表示关闭预算评估。
     * @param profile 预算档位。
     */
    setAssetBudgetProfile(profile: IAssetBudgetProfile | null): void;

    /**
     * 获取当前资源预算档位。
     * @returns 当前预算档位快照。
     */
    getAssetBudgetProfile(): IAssetBudgetProfile | null;

    /**
     * 获取当前资源预算状态。
     * @returns 预算评估结果。
     */
    getAssetBudgetStatus(): IAssetBudgetStatus;

    /**
     * 运行一次低内存清理。
     * @param level 清理级别，默认 `warning`。
     * @returns 清理前后预算状态和释放结果。
     */
    runLowMemoryCleanup(level?: AssetLowMemoryLevel): IAssetLowMemoryCleanupResult;

    /**
     * 设置资源释放后端。
     * @param backend 资源释放后端，为 `null` 时恢复为空实现。
     */
    setReleaseBackend(backend: IAssetReleaseBackend | null): void;

    /**
     * 设置资源进入空闲释放前的等待秒数。
     * `0` 表示关闭自动空闲释放。
     * @param seconds 空闲等待秒数。
     */
    setAssetIdleReleaseSeconds(seconds: number): void;

    /**
     * 设置 bundle 进入空闲卸载前的等待秒数。
     * `0` 表示关闭自动空闲卸载。
     * @param seconds 空闲等待秒数。
     */
    setBundleIdleReleaseSeconds(seconds: number): void;

    /**
     * 设置默认 bundle 释放策略。
     * 仅影响未显式设置策略的普通 bundle。
     * @param policy 默认释放策略。
     */
    setDefaultBundleReleasePolicy(policy: FLBundleReleasePolicy): void;

    /**
     * 为指定 bundle 设置释放策略。
     * @param bundleName bundle 名称。
     * @param policy 释放策略。
     */
    setBundleReleasePolicy(bundleName: string, policy: FLBundleReleasePolicy): void;

    /**
     * 获取指定 bundle 当前生效的释放策略。
     * @param bundleName bundle 名称。
     * @returns 当前生效的释放策略。
     */
    getBundleReleasePolicy(bundleName: string): FLBundleReleasePolicy;

    /**
     * 显式释放指定 bundle。
     * @param bundleName bundle 名称。
     * @param force 是否跳过策略限制，但不会绕过活动引用检查。
     * @returns 是否成功触发释放。
     */
    releaseBundle(bundleName: string, force?: boolean): boolean;

    /**
     * 显式释放当前未使用的 bundle。
     * @param force 是否跳过策略限制，但不会绕过活动引用检查。
     * @returns 本次成功释放的 bundle 名称列表。
     */
    releaseUnusedBundles(force?: boolean): string[];

    /**
     * 创建一个资源作用域。
     * @param name 作用域名称。
     * @returns 新建的资源作用域。
     */
    createAssetScope(name: string): IAssetScope;

    /**
     * 释放指定资源作用域及其持有的全部资源。
     * @param scopeOrId 作用域实例或作用域编号。
     * @returns 是否释放成功。
     */
    disposeAssetScope(scopeOrId: IAssetScope | string): boolean;

    /**
     * 按资源名称获取缓存资源。
     * 若同名资源来自多个来源，则返回 `null` 以避免歧义。
     * @param assetName 资源名称。
     * @returns 缓存中的资源对象，不存在或存在歧义时返回 `null`。
     */
    getAsset(assetName: string): Object | null;

    /**
     * 按资源名称获取缓存资源。
     * 若同名资源来自多个来源，则返回 `null` 以避免歧义。
     * @param assetName 资源名称。
     * @returns 缓存中的资源对象，不存在或存在歧义时返回 `null`。
     */
    getAsset<T>(assetName: string): T | null;

    /**
     * 按 bundle 与资源名称获取缓存资源。
     * @param bundleName bundle 名称。
     * @param assetName 资源名称。
     * @returns 缓存中的资源对象，不存在时返回 `null`。
     */
    getAsset(bundleName: string, assetName: string): Object | null;

    /**
     * 按 bundle 与资源名称获取缓存资源。
     * @param bundleName bundle 名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @returns 缓存中的资源对象，不存在时返回 `null`。
     */
    getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T | null;

    /**
     * 将已加载资源绑定到指定作用域，并返回显式持有句柄。
     * @param assetOrKey 已加载资源对象或资源记录 key。
     * @param scopeOrId 目标作用域实例或作用域编号。
     * @returns 成功时返回持有句柄，失败时返回 `null`。
     */
    retainLoadedAsset<T extends Object = Object>(assetOrKey: T | string, scopeOrId: IAssetScope | string): IAssetLease<T> | null;

    /**
     * 释放一次资源持有关系。
     * @param assetOrLease 资源对象、资源记录 key 或持有句柄。
     * @param scopeOrId 当第一个参数不是持有句柄时，可选指定作用域。
     * @returns 是否释放成功。
     */
    releaseAsset(assetOrLease: Object | string | IAssetLease, scopeOrId?: IAssetScope | string): boolean;

    /**
     * 获取指定资源记录的调试信息。
     * @param assetKey 资源记录 key。
     * @returns 调试信息，不存在时返回 `null`。
     */
    getAssetRecordInfo(assetKey: string): IAssetRecordInfo | null;

    /**
     * 获取指定 bundle 记录的调试信息。
     * @param bundleName bundle 名称。
     * @returns 调试信息，不存在时返回 `null`。
     */
    getBundleRecordInfo(bundleName: string): IBundleRecordInfo | null;

    /**
     * 获取指定作用域的调试信息。
     * @param scopeId 作用域编号。
     * @returns 调试信息，不存在时返回 `null`。
     */
    getScopeInfo(scopeId: string): IAssetScopeInfo | null;

    /**
     * 导出当前全部资源记录调试信息。
     * 返回结果按 `assetKey` 升序排序。
     * @returns 资源记录调试信息列表。
     */
    dumpAssetGraph(): IAssetRecordInfo[];

    /**
     * 导出当前全部 bundle 记录调试信息。
     * 返回结果按 `bundleName` 升序排序。
     * @returns bundle 记录调试信息列表。
     */
    dumpBundleGraph(): IBundleRecordInfo[];

    /**
     * 导出当前资源系统聚合诊断快照。
     * 一次性包含资源图、bundle 图、scope 信息与摘要统计。
     * @param options 快照过滤参数。
     * @returns 资源诊断快照。
     */
    dumpDiagnosticsSnapshot(options?: IAssetDiagnosticsSnapshotOptions): IAssetDiagnosticsSnapshot;

    /**
     * 注册运行时动态创建的资源对象。
     * 用于把 remote 派生资源、运行时生成资源接入 framework ownership 管理。
     * @param assetName 运行时资源逻辑名称。
     * @param runtimeAsset 运行时资源对象。
     * @param options 运行时资源注册参数。
     * @returns 注册后的资源记录 key。
     */
    registerRuntimeAsset<T extends Object = Object>(assetName: string, runtimeAsset: T, options?: IRuntimeAssetRegistrationOptions<T>): string;

    /**
     * 加载指定资源。
     * @param bundleName bundle 名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载指定资源。
     * @param bundleName bundle 名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @returns 资源加载句柄。
     */
    loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;

    /**
     * 加载远程资源。
     * @param url 资源地址。
     * @param loadAssetCallback 资源加载完成回调。
     * @param ext 扩展参数。
     */
    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;

    /**
     * 异步加载远程资源。
     * @param url 资源地址。
     * @param ext 扩展参数。
     * @returns 远程资源异步结果。
     */
    loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;

    /**
     * 加载资源包。
     * @param bundleName bundle 名称。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载资源包。
     * @param bundleName bundle 名称。
     * @returns 资源包异步结果。
     */
    loadBundleAsync<T>(bundleName: string): Promise<T>;

    /**
     * 加载预制体资源。
     * @param bundleName bundle 名称。
     * @param assetName 预制体名称。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载预制体资源。
     * @param bundleName bundle 名称。
     * @param assetName 预制体名称。
     * @returns 预制体加载句柄。
     */
    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;

    /**
     * 注册资源加载代理辅助器。
     * @param helper 资源加载辅助器实例。
     */
    addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;

    /**
     * 设置资源加载代理辅助器（与其它模块的 `set*Helper` 命名对齐的语义别名）。
     * @param helper 资源加载辅助器实例。
     */
    setLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
}
