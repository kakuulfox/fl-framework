/**
 * 资源诊断历史摘要。
 * 用于在快照过滤视图中，仍保留对 released history 总量与时间范围的观察能力。
 */
export interface IAssetDiagnosticsHistorySummary {
    /**
     * 当前已进入历史保留态的记录数量。
     */
    readonly recordCount: number;

    /**
     * 当前历史记录中最早进入历史态的时间戳。
     * 没有历史记录时返回 `null`。
     */
    readonly oldestReleasedAt: number | null;

    /**
     * 当前历史记录中最近进入历史态的时间戳。
     * 没有历史记录时返回 `null`。
     */
    readonly newestReleasedAt: number | null;
}
