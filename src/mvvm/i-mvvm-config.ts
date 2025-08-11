export interface IMVVMConfig {
    /**
     * 是否使用浅观察模式（优化大型数组/集合性能）
     * @default false
     */
    shallow?: boolean;

    /**
     * 是否启用批量更新（优化频繁更新场景）
     * @default true
     */
    batchUpdates?: boolean;

    /**
     * 是否自动观察数组元素（启用数组元素级别订阅）
     * @default false
     */
    observeArrayElements?: boolean;
}