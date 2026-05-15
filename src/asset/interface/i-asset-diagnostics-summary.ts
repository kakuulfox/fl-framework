import { AssetBudgetSeverity } from "./i-asset-budget";

/**
 * 资源诊断摘要信息。
 * 用于快速观察当前资源系统的大盘状态。
 */
export interface IAssetDiagnosticsSummary {
    /**
     * 当前资源记录总数。
     */
    readonly assetCount: number;

    /**
     * 当前仍处于活跃诊断集合中的记录数量。
     * 包含 `Loaded / Retained / Idle` 三类记录。
     */
    readonly currentRecordCount: number;

    /**
     * 当前已进入历史保留态的记录数量。
     */
    readonly historyRecordCount: number;

    /**
     * 当前仍持有原生资源对象的资源记录数量。
     */
    readonly activeAssetCount: number;

    /**
     * 当前仍存在逻辑持有关系的资源记录数量。
     */
    readonly retainedAssetCount: number;

    /**
     * 当前已进入空闲态的资源记录数量。
     */
    readonly idleAssetCount: number;

    /**
     * 当前仍持有底层 retain / 引用计数的资源记录数量。
     */
    readonly backendRetainedAssetCount: number;

    /**
     * 当前逻辑引用已归零，但底层仍暂未释放的资源记录数量。
     */
    readonly backendRetainedIdleAssetCount: number;

    /**
     * 当前 bundle 记录总数。
     */
    readonly bundleCount: number;

    /**
     * 当前仍持有原生 bundle 对象的 bundle 数量。
     */
    readonly loadedBundleCount: number;

    /**
     * 当前非强制模式下可手动卸载的 bundle 数量。
     */
    readonly unloadableBundleCount: number;

    /**
     * 当前存活的资源作用域数量。
     */
    readonly scopeCount: number;

    /**
     * 当前资源预算状态。
     */
    readonly budgetSeverity: AssetBudgetSeverity;
}
