import { IAssetRecordInfo } from "./i-asset-record-info";
import { IAssetScopeInfo } from "./i-asset-scope-info";
import { IBundleRecordInfo } from "./i-bundle-record-info";
import { IAssetDiagnosticsSummary } from "./i-asset-diagnostics-summary";
import { IAssetDiagnosticsHistorySummary } from "./i-asset-diagnostics-history-summary";
import { IAssetDiagnosticsRetentionConfig } from "./i-asset-diagnostics-retention-config";
import { IAssetBudgetStatus } from "./i-asset-budget";

/**
 * 资源诊断快照。
 * 用于一次性导出资产、bundle、scope 与摘要统计，便于项目侧排查泄漏与卸载阻塞。
 */
export interface IAssetDiagnosticsSnapshot {
    /**
     * 当前资源记录图。
     * 结果按 `assetKey` 升序排序。
     */
    readonly assetGraph: IAssetRecordInfo[];

    /**
     * 当前 bundle 记录图。
     * 结果按 `bundleName` 升序排序。
     */
    readonly bundleGraph: IBundleRecordInfo[];

    /**
     * 当前资源作用域信息列表。
     * 结果按 `id` 升序排序。
     */
    readonly scopeInfos: IAssetScopeInfo[];

    /**
     * 当前诊断摘要统计。
     */
    readonly summary: IAssetDiagnosticsSummary;

    /**
     * 当前资源预算评估结果。
     */
    readonly budgetStatus: IAssetBudgetStatus;

    /**
     * 当前 released history 的聚合摘要。
     * 当调用方显式关闭该输出时返回 `null`。
     */
    readonly historySummary: IAssetDiagnosticsHistorySummary | null;

    /**
     * 当前诊断历史保留配置。
     * 当前阶段主要用于表达默认兼容策略和后续治理边界。
     */
    readonly retentionConfig: IAssetDiagnosticsRetentionConfig;

    /**
     * 当前逻辑已空闲，但底层仍暂时保留的资源记录 key 列表。
     * 常用于定位 idle 窗口下尚未实际释放的资源。
     */
    readonly backendRetainedIdleAssetKeys: string[];

    /**
     * 当前仍被阻塞、无法在非强制模式下卸载的已加载 bundle 名称列表。
     */
    readonly unloadBlockedBundleNames: string[];
}
