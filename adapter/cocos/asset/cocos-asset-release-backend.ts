import { AssetManager, assetManager, resources } from "cc";
import { asset } from "../../../src/fl-framework-core";

/**
 * Cocos bundle 释放模式。
 */
export type CocosBundleReleaseMode = "none" | "release-unused" | "release-all" | "remove-bundle";

/**
 * Cocos 资源释放后端配置。
 */
export interface CocosAssetReleaseBackendOptions {
    /**
     * Bundle 逻辑引用归零后的释放策略。
     * 默认仅清空框架层引用，不主动卸载 bundle。
     */
    releaseBundleMode?: CocosBundleReleaseMode;

    /**
     * 是否保留 `resources` bundle，不对其执行 bundle 级卸载。
     * 默认开启。
     */
    preserveResourcesBundle?: boolean;
}

type RefCountAssetLike = {
    addRef?: () => unknown;
    decRef?: () => unknown;
    isValid?: boolean;
};

type BundleLike = {
    releaseAll?: () => void;
    releaseUnusedAssets?: () => void;
};

/**
 * Cocos Creator 资源释放后端。
 * 负责把框架层逻辑引用切换到 Cocos 的引用计数与 bundle 卸载行为。
 */
export class CocosAssetReleaseBackend implements asset.IAssetReleaseBackend {
    private readonly _releaseBundleMode: CocosBundleReleaseMode;
    private readonly _preserveResourcesBundle: boolean;

    /**
     * 创建 Cocos 资源释放后端。
     * @param options 释放策略配置。
     */
    constructor(options?: CocosAssetReleaseBackendOptions) {
        this._releaseBundleMode = options?.releaseBundleMode ?? "none";
        this._preserveResourcesBundle = options?.preserveResourcesBundle ?? true;
    }

    /**
     * 将资源逻辑引用切换为 Cocos `addRef`。
     * @param nativeAsset 原生资源对象。
     */
    retainAsset(nativeAsset: Object): void {
        const assetLike = nativeAsset as RefCountAssetLike | null;
        if (!assetLike || !this.canTouchAsset(assetLike)) {
            return;
        }

        assetLike.addRef?.();
    }

    /**
     * 将资源逻辑引用切换为 Cocos `decRef`。
     * @param nativeAsset 原生资源对象。
     */
    releaseAsset(nativeAsset: Object): void {
        const assetLike = nativeAsset as RefCountAssetLike | null;
        if (!assetLike || !this.canTouchAsset(assetLike)) {
            return;
        }

        assetLike.decRef?.();
    }

    /**
     * Bundle retain 当前不映射到底层操作。
     * Cocos bundle 本身没有与资源一致的 `addRef` 语义，后续由 bundle 策略统一处理。
     * @param _bundleName bundle 名称。
     * @param _bundle 原生 bundle 对象。
     */
    retainBundle(_bundleName: string, _bundle: Object): void {
    }

    /**
     * 当 bundle 逻辑引用归零时，按配置执行释放策略。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    releaseBundle(bundleName: string, bundle: Object): void {
        const bundleLike = bundle as BundleLike | null;
        if (!bundleLike) {
            return;
        }

        if (this._preserveResourcesBundle && this.isResourcesBundle(bundleName, bundle)) {
            return;
        }

        switch (this._releaseBundleMode) {
            case "release-unused":
                bundleLike.releaseUnusedAssets?.();
                return;
            case "release-all":
                bundleLike.releaseAll?.();
                return;
            case "remove-bundle":
                bundleLike.releaseAll?.();
                if (typeof (assetManager as { removeBundle?: (bundle: AssetManager.Bundle) => void }).removeBundle === "function") {
                    (assetManager as { removeBundle: (bundle: AssetManager.Bundle) => void }).removeBundle(bundle as AssetManager.Bundle);
                }
                return;
            case "none":
            default:
                return;
        }
    }

    private canTouchAsset(assetLike: RefCountAssetLike): boolean {
        return assetLike.isValid !== false;
    }

    private isResourcesBundle(bundleName: string, bundle: Object): boolean {
        return bundleName === "resources" || bundle === resources;
    }
}
