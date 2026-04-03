/**
 * 资源诊断快照过滤参数。
 * 用于在不直接接触内部存储结构的前提下切换调试视图。
 */
export interface IAssetDiagnosticsSnapshotOptions {
    /**
     * 是否只输出当前记录视图。
     * 为 `true` 时会排除 released history 记录，但会保留 `Loaded / Retained / Idle` 记录。
     */
    readonly activeOnly?: boolean;

    /**
     * 是否在快照中包含已释放历史记录。
     * 未传入时使用模块当前默认配置。
     * 当 `activeOnly = true` 时，该参数会被忽略。
     */
    readonly includeReleasedHistory?: boolean;

    /**
     * 是否输出历史摘要。
     * 默认为 `true`。
     */
    readonly includeHistorySummary?: boolean;
}
