/**
 * 资源记录状态。
 */
export enum FLAssetRecordState {
    /**
     * 已加载，但当前还没有被任何 scope 持有。
     */
    Loaded = 0,

    /**
     * 当前正被一个或多个 scope 持有。
     */
    Retained,

    /**
     * 当前没有活跃引用，但仍保留在缓存中等待后续释放策略处理。
     */
    Idle,

    /**
     * 资源记录已经被释放或移除。
     */
    Released,
}
