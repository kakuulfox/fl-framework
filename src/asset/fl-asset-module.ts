import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FLLoadCompleteCallback } from "./enum/asset-type";
import { FLAssetHandle } from "./handle/fl-asset-handle";
import { IFLAssetModule } from "./i-fl-asset-module";
import { IFLLoadAssetAgentHelper } from "./i-fl-load-asset-agent-helper";

type AssetCacheKind = "asset" | "prefab" | "bundle" | "remote";

export class FLAssetModule extends FLFrameworkModule implements IFLAssetModule {
    private _assetHelper: IFLLoadAssetAgentHelper;
    private readonly _assetCache: Map<string, Object> = new Map();

    public override init(): void {
        this._assetCache.clear();
    }

    public override destroy(): void {
        this._assetCache.clear();
        this._assetHelper = null;
    }

    addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void {
        this._assetHelper = helper;
    }

    public override update(elapseSeconds: number, realElapseSec: number): void {
    }

    getAsset(assetName: string): Object;
    getAsset<T>(assetName: string): T;
    getAsset(bundleName: string, assetName: string): Object;
    getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T;
    getAsset(assetNameOrBundleName: string, assetName?: string, assetType?: Constructor<any>): Object {
        if (!assetNameOrBundleName) {
            throw new FlFrameworkException("Asset name is invalid.");
        }

        if (assetName === undefined) {
            return this._assetCache.get(assetNameOrBundleName) ?? null;
        }

        const scopedKey = this.createScopedAssetCacheKey(assetNameOrBundleName, assetName, assetType);
        return this._assetCache.get(scopedKey) ?? null;
    }

    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadAsset(bundleName, assetName, assetType, (handle) => {
            this.cacheLoadedAsset("asset", bundleName, assetName, handle?.asset, assetType);
            loadAssetCallback?.(handle);
        });
    }

    async loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>> {
        this.checkAssetHelperValid();
        const handle = await this._assetHelper.loadAssetAsync(bundleName, assetName, assetType);
        this.cacheLoadedAsset("asset", bundleName, assetName, handle?.asset, assetType);
        return handle;
    }

    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadRemote(url, (handle) => {
            this.cacheLoadedAsset("remote", "", url, handle?.asset);
            loadAssetCallback?.(handle);
        }, ext);
    }

    async loadRemoteAsync<T>(url: string, ext?: Object): Promise<T> {
        this.checkAssetHelperValid();
        const asset = await this._assetHelper.loadRemoteAsync<T>(url, ext);
        this.cacheLoadedAsset("remote", "", url, asset as Object);
        return asset;
    }

    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadPrefab(bundleName, assetName, (handle) => {
            this.cacheLoadedAsset("prefab", bundleName, assetName, handle?.asset);
            loadAssetCallback?.(handle);
        });
    }

    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle> {
        this.checkAssetHelperValid();
        return this._assetHelper.loadPrefabAsync(bundleName, assetName).then((handle) => {
            this.cacheLoadedAsset("prefab", bundleName, assetName, handle?.asset);
            return handle;
        });
    }

    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadBundle(bundleName, (handle) => {
            this.cacheLoadedAsset("bundle", "", bundleName, handle?.asset);
            loadAssetCallback?.(handle);
        });
    }

    async loadBundleAsync<T>(bundleName: string): Promise<T> {
        this.checkAssetHelperValid();
        const bundle = await this._assetHelper.loadBundleAsync<T>(bundleName);
        this.cacheLoadedAsset("bundle", "", bundleName, bundle as Object);
        return bundle;
    }

    private checkAssetHelperValid(): void {
        if (!this._assetHelper) {
            throw new FlFrameworkException("Asset helper is invalid.");
        }
    }

    private cacheLoadedAsset(kind: AssetCacheKind, bundleName: string, assetName: string, asset: Object | null | undefined, assetType?: Constructor<any>): void {
        if (!assetName) {
            return;
        }

        const primaryKey = this.createAssetCacheKey(kind, bundleName, assetName, assetType);
        const scopedKey = this.createScopedAssetCacheKey(bundleName, assetName, assetType);
        if (asset == null) {
            this._assetCache.delete(primaryKey);
            this._assetCache.delete(scopedKey);
            return;
        }

        this._assetCache.set(primaryKey, asset);
        this._assetCache.set(scopedKey, asset);
        this._assetCache.set(assetName, asset);
    }

    private createAssetCacheKey(kind: AssetCacheKind, bundleName: string, assetName: string, assetType?: Constructor<any>): string {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = assetType?.name || "";
        return `${kind}:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }

    private createScopedAssetCacheKey(bundleName: string, assetName: string, assetType?: Constructor<any>): string {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = assetType?.name || "";
        return `scope:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }
}
