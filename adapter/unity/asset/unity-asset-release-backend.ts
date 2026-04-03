import * as fl from "../../../src/fl-framework-core";

/**
 * Unity 资源释放桥接接口。
 * 用于把框架层 retain/release 行为映射到 Unity 宿主实现。
 */
export interface UnityAssetReleaseBridge {
    /**
     * 当资源逻辑引用从 `0 -> 1` 时执行的宿主 retain。
     * @param asset 原生资源对象。
     */
    retainAsset(asset: Object): void;

    /**
     * 当资源逻辑引用从 `1 -> 0` 时执行的宿主 release。
     * @param asset 原生资源对象。
     */
    releaseAsset(asset: Object): void;

    /**
     * 当 bundle 逻辑引用从 `0 -> 1` 时执行的宿主 retain。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    retainBundle(bundleName: string, bundle: Object): void;

    /**
     * 当 bundle 逻辑引用从 `1 -> 0` 时执行的宿主 release。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    releaseBundle(bundleName: string, bundle: Object): void;
}

/**
 * Unity 资源释放桥接钩子集合。
 * 项目侧可以只实现自己当前需要的部分 retain/release 行为。
 */
export interface UnityAssetReleaseBridgeHooks {
    /**
     * 资源 retain 钩子。
     * @param asset 原生资源对象。
     */
    retainAsset?(asset: Object): void;

    /**
     * 资源 release 钩子。
     * @param asset 原生资源对象。
     */
    releaseAsset?(asset: Object): void;

    /**
     * Bundle retain 钩子。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    retainBundle?(bundleName: string, bundle: Object): void;

    /**
     * Bundle release 钩子。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    releaseBundle?(bundleName: string, bundle: Object): void;
}

/**
 * Unity 资源释放后端初始化参数。
 */
export interface UnityAssetReleaseBackendOptions {
    /**
     * Unity 宿主释放桥接。
     * 既可以传完整桥接对象，也可以只传部分钩子。
     */
    bridge?: UnityAssetReleaseBridge | UnityAssetReleaseBridgeHooks;
}

/**
 * Unity 资源释放后端。
 * 用于把框架 ownership 生命周期映射到 Unity 宿主实现。
 */
export class UnityAssetReleaseBackend implements fl.asset.IAssetReleaseBackend {
    private readonly _bridge: UnityAssetReleaseBridgeHooks;

    /**
     * 创建 Unity 资源释放后端。
     * @param options 释放桥接配置。
     */
    constructor(options?: UnityAssetReleaseBackendOptions | UnityAssetReleaseBridge) {
        if (this.isBridge(options)) {
            this._bridge = options;
            return;
        }

        this._bridge = options?.bridge ?? {};
    }

    /**
     * 触发 Unity 侧资源 retain。
     * @param asset 原生资源对象。
     */
    retainAsset(asset: Object): void {
        this._bridge.retainAsset?.(asset);
    }

    /**
     * 触发 Unity 侧资源 release。
     * @param asset 原生资源对象。
     */
    releaseAsset(asset: Object): void {
        this._bridge.releaseAsset?.(asset);
    }

    /**
     * 触发 Unity 侧 bundle retain。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    retainBundle(bundleName: string, bundle: Object): void {
        this._bridge.retainBundle?.(bundleName, bundle);
    }

    /**
     * 触发 Unity 侧 bundle release。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    releaseBundle(bundleName: string, bundle: Object): void {
        this._bridge.releaseBundle?.(bundleName, bundle);
    }

    private isBridge(value: unknown): value is UnityAssetReleaseBridge {
        const candidate = value as Partial<UnityAssetReleaseBridge> | null | undefined;
        return typeof candidate?.retainAsset === "function"
            && typeof candidate.releaseAsset === "function"
            && typeof candidate.retainBundle === "function"
            && typeof candidate.releaseBundle === "function";
    }
}
