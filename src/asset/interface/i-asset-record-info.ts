import { FLAssetRecordState } from "../enum/fl-asset-record-state";

/**
 * 资源记录调试信息接口。
 */
export interface IAssetRecordInfo {
    /**
     * 资源记录唯一 key。
     */
    readonly assetKey: string;

    /**
     * 资源所属 bundle 名称。
     */
    readonly bundleName: string;

    /**
     * 资源逻辑名称。
     */
    readonly assetName: string;

    /**
     * 资源缓存类别，例如 `asset`、`prefab`、`bundle`、`remote`。
     */
    readonly kind: string;

    /**
     * 资源类型名称。
     */
    readonly typeName: string;

    /**
     * 当前资源记录状态。
     */
    readonly state: FLAssetRecordState;

    /**
     * 当前记录是否处于“已释放但仍保留在诊断历史中”的历史态。
     */
    readonly isHistoryRecord: boolean;

    /**
     * 当前逻辑引用计数。
     */
    readonly refCount: number;

    /**
     * 当前是否仍持有引擎侧 retain / 引用计数。
     * 该字段用于区分“逻辑引用已归零，但底层原生资源仍由框架暂时保留”的场景。
     */
    readonly isBackendRetained: boolean;

    /**
     * 当前持有该资源的作用域编号列表。
     */
    readonly ownerScopeIds: string[];

    /**
     * 当前资源依赖的父级资源记录 key 列表。
     * 动态派生资源可通过该字段追踪来源资源。
     */
    readonly parentAssetKeys: string[];

    /**
     * 当前资源最后一次访问时间戳。
     */
    readonly lastAccessTime: number;

    /**
     * 当前记录进入历史保留态的时间戳。
     * 未进入历史态时返回 `null`。
     */
    readonly releasedAt: number | null;

    /**
     * 当前资源原生对象。
     */
    readonly asset: Object | null;
}
