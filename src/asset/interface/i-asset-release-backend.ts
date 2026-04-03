/**
 * 资源释放后端接口。
 * 用于把框架层的逻辑引用变化映射到具体引擎的真实 retain/release 行为。
 */
export interface IAssetReleaseBackend {
    /**
     * 当资源逻辑引用从 `0` 变为 `1` 时调用。
     * @param asset 原生资源对象。
     */
    retainAsset(asset: Object): void;

    /**
     * 当资源逻辑引用从 `1` 变为 `0` 时调用。
     * @param asset 原生资源对象。
     */
    releaseAsset(asset: Object): void;

    /**
     * 当 bundle 逻辑引用从 `0` 变为 `1` 时调用。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    retainBundle(bundleName: string, bundle: Object): void;

    /**
     * 当 bundle 逻辑引用从 `1` 变为 `0` 时调用。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    releaseBundle(bundleName: string, bundle: Object): void;
}
