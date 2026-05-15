export type AssetBudgetSeverity = "ok" | "warning" | "critical";

export type AssetLowMemoryLevel = "warning" | "critical";

export type AssetBudgetMetric =
    | "activeAssetCount"
    | "retainedAssetCount"
    | "idleAssetCount"
    | "backendRetainedIdleAssetCount"
    | "bundleCount"
    | "loadedBundleCount"
    | "scopeCount";

/**
 * 资源预算档位配置。
 */
export interface IAssetBudgetProfile {
    /**
     * 预算档位名称。
     */
    readonly name: string;
    /**
     * 最大活跃资源记录数量。
     */
    readonly maxActiveAssetCount?: number;
    /**
     * 最大逻辑持有资源数量。
     */
    readonly maxRetainedAssetCount?: number;
    /**
     * 最大空闲资源记录数量。
     */
    readonly maxIdleAssetCount?: number;
    /**
     * 最大底层仍保留的空闲资源数量。
     */
    readonly maxBackendRetainedIdleAssetCount?: number;
    /**
     * 最大 bundle 记录数量。
     */
    readonly maxBundleCount?: number;
    /**
     * 最大已加载 bundle 数量。
     */
    readonly maxLoadedBundleCount?: number;
    /**
     * 最大资源作用域数量。
     */
    readonly maxScopeCount?: number;
}

/**
 * 单项资源预算超限信息。
 */
export interface IAssetBudgetExceededItem {
    /**
     * 超限指标名称。
     */
    readonly metric: AssetBudgetMetric;
    /**
     * 当前指标值。
     */
    readonly value: number;
    /**
     * 当前预算上限。
     */
    readonly limit: number;
    /**
     * 超限严重级别。
     */
    readonly severity: AssetBudgetSeverity;
    /**
     * 面向诊断展示的超限说明。
     */
    readonly message: string;
}

/**
 * 资源预算评估状态。
 */
export interface IAssetBudgetStatus {
    /**
     * 状态采集时间戳，单位毫秒。
     */
    readonly capturedAt: number;
    /**
     * 当前使用的预算档位。
     */
    readonly profile: IAssetBudgetProfile | null;
    /**
     * 当前整体预算严重级别。
     */
    readonly severity: AssetBudgetSeverity;
    /**
     * 当前全部超限项。
     */
    readonly exceeded: IAssetBudgetExceededItem[];
}

/**
 * 低内存清理执行结果。
 */
export interface IAssetLowMemoryCleanupResult {
    /**
     * 本次低内存清理级别。
     */
    readonly level: AssetLowMemoryLevel;
    /**
     * 本次释放的资源记录 key 列表。
     */
    readonly releasedAssetKeys: string[];
    /**
     * 本次卸载的 bundle 名称列表。
     */
    readonly releasedBundleNames: string[];
    /**
     * 清理前的预算状态。
     */
    readonly before: IAssetBudgetStatus;
    /**
     * 清理后的预算状态。
     */
    readonly after: IAssetBudgetStatus;
}
