import { FLBundleReleasePolicy } from "../enum/fl-bundle-release-policy";

/**
 * Bundle 记录调试信息接口。
 */
export interface IBundleRecordInfo {
    /**
     * Bundle 名称。
     */
    readonly bundleName: string;

    /**
     * 当前 bundle 逻辑引用计数。
     */
    readonly refCount: number;

    /**
     * 当前 bundle 历史关联过的资源记录 key 列表。
     * 该字段用于追踪 bundle 曾经承载过哪些资源，不代表这些资源当前仍然处于活跃状态。
     */
    readonly assetKeys: string[];

    /**
     * 当前 bundle 下仍存在原生资源对象的记录 key 列表。
     * 该字段用于快速查看 bundle 当前还有哪些资源尚未进入 `asset = null` 状态。
     */
    readonly activeAssetKeys: string[];

    /**
     * 当前 bundle 下仍存在逻辑持有关系的记录 key 列表。
     * 该字段用于快速定位是谁仍在阻止 bundle 进入可卸载状态。
     */
    readonly retainedAssetKeys: string[];

    /**
     * 当前 bundle 对应的原生对象。
     */
    readonly bundle: Object | null;

    /**
     * 当前 bundle 最后一次访问时间戳。
     */
    readonly lastAccessTime: number;

    /**
     * 当前 bundle 释放策略。
     */
    readonly policy: FLBundleReleasePolicy;

    /**
     * 当前 bundle 在非强制模式下是否可手动卸载。
     */
    readonly isUnloadable: boolean;
}
