/**
 * 资源诊断记录保留配置。
 * 用于表达当前 runtime 对“已释放历史记录”的保留模型。
 */
export interface IAssetDiagnosticsRetentionConfig {
    /**
     * 已释放历史记录保留秒数。
     * `null` 表示当前未设置时间窗口上限，保持兼容现有默认行为。
     */
    readonly releasedHistoryRetentionSeconds: number | null;

    /**
     * 已释放历史记录最大数量。
     * `null` 表示当前未设置历史数量上限，保持兼容现有默认行为。
     */
    readonly maxReleasedHistoryCount: number | null;

    /**
     * 默认导出的诊断快照是否包含已释放历史记录。
     * 当前默认值应保持为 `true`，以兼容现有排障语义。
     */
    readonly defaultIncludeReleasedHistory: boolean;
}

