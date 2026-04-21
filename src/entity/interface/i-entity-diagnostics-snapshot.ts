import { EntityStatus } from "../entity-status";

/**
 * 实体分组诊断信息。
 */
export interface IEntityDiagnosticsGroupInfo {
    /**
     * 分组名称。
     */
    readonly name: string;

    /**
     * 当前已加载实体数量。
     */
    readonly entityCount: number;

    /**
     * 实例池自动释放间隔秒数。
     */
    readonly instanceAutoReleaseInterval: number;

    /**
     * 实例池容量。
     */
    readonly instanceCapacity: number;

    /**
     * 实例池对象过期秒数。
     */
    readonly instanceExpireTime: number;

    /**
     * 实例池优先级。
     */
    readonly instancePriority: number;
}

/**
 * 已加载实体诊断信息。
 */
export interface IEntityDiagnosticsInfo {
    /**
     * 实体编号。
     */
    readonly entityId: number;

    /**
     * 实体资源名。
     */
    readonly assetName: string;

    /**
     * 实体所属 bundle 名称。
     */
    readonly bundleName: string;

    /**
     * 所属实体分组名称。
     */
    readonly groupName: string;

    /**
     * 实体生命周期状态。
     */
    readonly status: EntityStatus;

    /**
     * 父实体编号。
     */
    readonly parentEntityId: number | null;

    /**
     * 子实体编号列表。
     */
    readonly childEntityIds: number[];
}

/**
 * 实体模块诊断快照。
 */
export interface IEntityDiagnosticsSnapshot {
    /**
     * 当前已加载实体数量。
     */
    readonly entityCount: number;

    /**
     * 当前实体分组数量。
     */
    readonly entityGroupCount: number;

    /**
     * 当前正在加载的实体数量。
     */
    readonly loadingEntityCount: number;

    /**
     * 当前等待加载完成后立即隐藏的实体数量。
     */
    readonly releaseOnLoadEntityCount: number;

    /**
     * 实体分组诊断列表。
     */
    readonly groups: IEntityDiagnosticsGroupInfo[];

    /**
     * 已加载实体诊断列表。
     */
    readonly entities: IEntityDiagnosticsInfo[];

    /**
     * 正在加载的实体编号列表。
     */
    readonly loadingEntityIds: number[];

    /**
     * 等待加载完成后立即隐藏的实体编号列表。
     */
    readonly releaseOnLoadEntityIds: number[];
}
