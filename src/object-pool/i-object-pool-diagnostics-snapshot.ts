/**
 * 对象池诊断信息。
 */
export interface IObjectPoolDiagnosticsInfo {
    /**
     * 对象池名称。
     */
    readonly name: string;

    /**
     * 对象池完整名称。
     */
    readonly fullName: string;

    /**
     * 对象类型名称。
     */
    readonly objectTypeName: string;

    /**
     * 当前对象总数。
     */
    readonly count: number;

    /**
     * 当前可释放对象数量。
     */
    readonly canReleaseCount: number;

    /**
     * 是否允许多次获取同一对象。
     */
    readonly allowMultiSpawn: boolean;

    /**
     * 自动释放间隔秒数。
     */
    readonly autoReleaseInterval: number;

    /**
     * 对象池容量。
     */
    readonly capacity: number;

    /**
     * 对象过期秒数。
     */
    readonly expiredTime: number;

    /**
     * 对象池优先级。
     */
    readonly priority: number;
}

/**
 * 对象池模块诊断快照。
 */
export interface IObjectPoolDiagnosticsSnapshot {
    /**
     * 当前对象池数量。
     */
    readonly poolCount: number;

    /**
     * 当前对象总数。
     */
    readonly objectCount: number;

    /**
     * 当前可释放对象总数。
     */
    readonly canReleaseObjectCount: number;

    /**
     * 对象池诊断列表。
     */
    readonly pools: IObjectPoolDiagnosticsInfo[];
}
