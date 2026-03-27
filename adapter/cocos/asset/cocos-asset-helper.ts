import { Asset, AssetManager, assetManager, Prefab, resources } from "cc";
import { asset, Constructor, FCEventHandler, FLEventHandlerType, ReferencePool } from "../../../src/fl-framework-core";
import { AssetAddressOperation, IAssetAddressResolver, LogicalAssetAddressResolver, ResolvedAssetAddress } from "../../common/asset-address-resolver";

/**
 * Cocos bundle 解析函数。
 * @param bundleName 逻辑包名。
 * @returns Cocos bundle 实例。
 */
export type CocosBundleResolver = (bundleName: string) => Promise<AssetManager.Bundle>;

/**
 * Cocos 资源地址解析结果。
 */
export interface CocosResolvedAssetAddress extends ResolvedAssetAddress {
    /** 解析后用于 `assetManager.loadBundle` 的 bundle 名称。 */
    bundleName: string;
}

/**
 * Cocos 资源地址解析器。
 */
export type CocosAssetAddressResolver = IAssetAddressResolver<CocosResolvedAssetAddress>;

/**
 * Cocos 资源辅助器初始化参数。
 */
export interface CocosAssetHelperOptions {
    /** Cocos bundle 加载解析函数。 */
    bundleResolver?: CocosBundleResolver;

    /** 统一资源地址解析器。 */
    addressResolver?: CocosAssetAddressResolver;
}

/**
 * 远程资源加载配置。
 */
export interface CocosRemoteOptions {
    /** 远程资源扩展配置，例如图片后缀。 */
    ext?: string;
}

/**
 * 默认的 Cocos 资源地址解析器。
 * 使用统一逻辑地址解析结果，并将 `packageName` 映射为 Cocos bundle 名称。
 */
class DefaultCocosAssetAddressResolver implements CocosAssetAddressResolver {
    private readonly _logicalAddressResolver = new LogicalAssetAddressResolver();

    /**
     * 解析 Cocos 资源地址。
     * @param request 资源解析请求。
     * @returns Cocos 可直接使用的地址结果。
     */
    resolve(request: { bundleName: string; assetName: string; operation: AssetAddressOperation }): CocosResolvedAssetAddress {
        const resolved = this._logicalAddressResolver.resolve(request);
        return {
            ...resolved,
            bundleName: resolved.packageName
        };
    }
}

/**
 * Cocos Creator 资源加载辅助器。
 * 对接框架统一的资源模块接口，并将资源加载事件转换为框架事件。
 */
export class CocosAssetHelper implements asset.IFLLoadAssetAgentHelper {
    private readonly _updateEventHandler = new FCEventHandler<asset.event.LoadAssetAgentHelperUpdateEventArgs>();
    private readonly _loadCompleteEventHandler = new FCEventHandler<asset.event.LoadAssetAgentHelperLoadCompleteEventArgs>();
    private readonly _errorEventHandler = new FCEventHandler<asset.event.LoadAssetAgentHelperErrorEventArgs>();
    private readonly _bundleResolver: CocosBundleResolver;
    private readonly _addressResolver: CocosAssetAddressResolver;

    /**
     * 创建 Cocos 资源辅助器。
     * @param options 资源辅助器配置，或直接传入 bundle 解析函数。
     */
    constructor(options?: CocosAssetHelperOptions | CocosBundleResolver) {
        if (typeof options === "function") {
            this._bundleResolver = options;
            this._addressResolver = new DefaultCocosAssetAddressResolver();
            return;
        }

        this._bundleResolver = options?.bundleResolver ?? this.defaultBundleResolver;
        this._addressResolver = options?.addressResolver ?? new DefaultCocosAssetAddressResolver();
    }

    /** 资源加载进度事件。 */
    LoadAssetAgentHelperUpdate: FLEventHandlerType<asset.event.LoadAssetAgentHelperUpdateEventArgs> = {
        add: (handler) => this._updateEventHandler.subscribe(handler),
        remove: (handler) => this._updateEventHandler.unsubscribe(handler)
    };

    /** 资源加载完成事件。 */
    LoadAssetAgentHelperLoadComplete: FLEventHandlerType<asset.event.LoadAssetAgentHelperLoadCompleteEventArgs> = {
        add: (handler) => this._loadCompleteEventHandler.subscribe(handler),
        remove: (handler) => this._loadCompleteEventHandler.unsubscribe(handler)
    };

    /** 资源加载失败事件。 */
    LoadAssetAgentHelperError: FLEventHandlerType<asset.event.LoadAssetAgentHelperErrorEventArgs> = {
        add: (handler) => this._errorEventHandler.subscribe(handler),
        remove: (handler) => this._errorEventHandler.unsubscribe(handler)
    };

    /**
     * 以回调方式加载普通资源。
     * @param bundleName 逻辑包名。
     * @param assetName 逻辑资源名。
     * @param assetType 资源类型。
     * @param loadAssetCallback 加载完成回调。
     */
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: asset.type.FLLoadCompleteCallback): void {
        void this.loadAssetAsync(bundleName, assetName, assetType)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error: Error) => loadAssetCallback?.(asset.FLAssetHandle.create<T>(null, 0, error)));
    }

    /**
     * 以 Promise 方式加载普通资源。
     * @param bundleName 逻辑包名。
     * @param assetName 逻辑资源名。
     * @param assetType 资源类型。
     * @returns 资源加载句柄。
     */
    async loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<asset.FLAssetHandle<T>> {
        return this.wrapAssetLoad(asset.FLLoadAssetProgressType.LoadAsset, async () => {
            const address = this.resolveAddress(bundleName, assetName, "asset");
            const bundle = await this.resolveBundle(address.bundleName);
            return this.loadFromBundle(bundle, address.assetPath, assetType as unknown as Constructor<Asset>) as Promise<T>;
        });
    }

    /**
     * 以回调方式加载预制体。
     * @param bundleName 逻辑包名。
     * @param assetName 逻辑预制体名。
     * @param loadAssetCallback 加载完成回调。
     */
    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: asset.type.FLLoadCompleteCallback): void {
        this.loadAsset(bundleName, assetName, Prefab as Constructor<Prefab>, loadAssetCallback);
    }

    /**
     * 以 Promise 方式加载预制体。
     * @param bundleName 逻辑包名。
     * @param assetName 逻辑预制体名。
     * @returns 预制体加载句柄。
     */
    loadPrefabAsync(bundleName: string, assetName: string): Promise<asset.FLAssetHandle> {
        return this.loadAssetAsync(bundleName, assetName, Prefab as Constructor<Prefab>);
    }

    /**
     * 以回调方式加载远程资源。
     * @param url 远程资源地址。
     * @param loadAssetCallback 加载完成回调。
     * @param ext 远程资源扩展配置。
     */
    loadRemote<T>(url: string, loadAssetCallback: asset.type.FLLoadCompleteCallback, ext?: Object): void {
        const startTime = Date.now();
        void this.loadRemoteAsync<T>(url, ext)
            .then((remoteAsset) => loadAssetCallback?.(asset.FLAssetHandle.create<T>(remoteAsset as Object, Date.now() - startTime, null)))
            .catch((error: Error) => loadAssetCallback?.(asset.FLAssetHandle.create<T>(null, Date.now() - startTime, error)));
    }

    /**
     * 以 Promise 方式加载远程资源。
     * @param url 远程资源地址。
     * @param ext 远程资源扩展配置。
     * @returns 远程资源对象。
     */
    async loadRemoteAsync<T>(url: string, ext?: Object): Promise<T> {
        const options = ext as CocosRemoteOptions | undefined;
        const startTime = Date.now();
        this.emitUpdate(asset.FLLoadAssetProgressType.LoadAsset, 0);

        try {
            const remoteAsset = await new Promise<Asset>((resolve, reject) => {
                assetManager.loadRemote<Asset>(url, options ?? {}, (error: Error | null, result: Asset) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve(result);
                });
            });

            this.emitUpdate(asset.FLLoadAssetProgressType.LoadAsset, 1);
            this.emitLoadComplete(remoteAsset as Object);
            return remoteAsset as unknown as T;
        } catch (error) {
            this.emitError(asset.FLLoadAssetStatus.AssetError, this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }

    /**
     * 以回调方式加载 bundle。
     * @param bundleName 逻辑包名。
     * @param loadAssetCallback 加载完成回调。
     */
    loadBundle(bundleName: string, loadAssetCallback: asset.type.FLLoadCompleteCallback): void {
        const startTime = Date.now();
        void this.loadBundleAsync(bundleName)
            .then((bundle) => loadAssetCallback?.(asset.FLAssetHandle.create(bundle as Object, Date.now() - startTime, null)))
            .catch((error: Error) => loadAssetCallback?.(asset.FLAssetHandle.create(null, Date.now() - startTime, error)));
    }

    /**
     * 以 Promise 方式加载 bundle。
     * @param bundleName 逻辑包名。
     * @returns bundle 实例。
     */
    async loadBundleAsync<T>(bundleName: string): Promise<T> {
        const startTime = Date.now();
        this.emitUpdate(asset.FLLoadAssetProgressType.LoadBundle, 0);

        try {
            const address = this.resolveAddress(bundleName, bundleName, "bundle");
            const bundle = await this.resolveBundle(address.bundleName);
            this.emitUpdate(asset.FLLoadAssetProgressType.LoadBundle, 1);
            this.emitLoadComplete(bundle as Object);
            return bundle as T;
        } catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }

    /**
     * 解析逻辑资源地址。
     * @param bundleName 逻辑包名。
     * @param assetName 逻辑资源名。
     * @param operation 当前操作类型。
     * @returns Cocos 可直接使用的地址结果。
     */
    private resolveAddress(bundleName: string, assetName: string, operation: AssetAddressOperation): CocosResolvedAssetAddress {
        return this._addressResolver.resolve({
            bundleName,
            assetName,
            operation
        });
    }

    /**
     * 封装普通资源加载流程，统一处理进度、耗时与错误事件。
     * @param progressType 进度类型。
     * @param runner 实际加载执行函数。
     * @returns 资源加载句柄。
     */
    private async wrapAssetLoad<T>(progressType: asset.FLLoadAssetProgressType, runner: () => Promise<T>): Promise<asset.FLAssetHandle<T>> {
        const startTime = Date.now();
        this.emitUpdate(progressType, 0);

        try {
            const loadedAsset = await runner();
            const duration = Date.now() - startTime;
            this.emitUpdate(progressType, 1);
            this.emitLoadComplete(loadedAsset as Object);
            return asset.FLAssetHandle.create<T>(loadedAsset as Object, duration, null);
        } catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }

    /**
     * 解析 bundle 实例。
     * `resources` 作为默认包特殊处理，不经过 `loadBundle`。
     * @param bundleName 逻辑包名。
     * @returns bundle 实例。
     */
    private async resolveBundle(bundleName: string): Promise<AssetManager.Bundle> {
        if (!bundleName || bundleName === "resources") {
            return resources;
        }
        return this._bundleResolver(bundleName);
    }

    /**
     * 从指定 bundle 加载资源。
     * @param bundle bundle 实例。
     * @param assetName 资源路径。
     * @param assetType 资源类型。
     * @returns 加载到的资源对象。
     */
    private async loadFromBundle(bundle: AssetManager.Bundle, assetName: string, assetType: Constructor<Asset>): Promise<Asset> {
        return new Promise<Asset>((resolve, reject) => {
            bundle.load(assetName, assetType as never, (finished: number, total: number) => {
                const progress = total > 0 ? finished / total : 0;
                this.emitUpdate(asset.FLLoadAssetProgressType.LoadAsset, progress);
            }, (error: Error | null, loadedAsset: Asset) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve(loadedAsset);
            });
        });
    }

    /**
     * 默认 bundle 解析实现。
     * @param bundleName bundle 名称。
     * @returns 加载到的 bundle 实例。
     */
    private defaultBundleResolver(bundleName: string): Promise<AssetManager.Bundle> {
        return new Promise((resolve, reject) => {
            assetManager.loadBundle(bundleName, (error: Error | null, bundle: AssetManager.Bundle) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve(bundle);
            });
        });
    }

    /**
     * 派发加载进度事件。
     * @param type 进度类型。
     * @param progress 进度值，范围为 `0-1`。
     */
    private emitUpdate(type: asset.FLLoadAssetProgressType, progress: number): void {
        const eventArgs = asset.event.LoadAssetAgentHelperUpdateEventArgs.create(type, progress);
        this._updateEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    /**
     * 派发加载完成事件。
     * @param loadedAsset 加载到的资源对象。
     */
    private emitLoadComplete(loadedAsset: Object): void {
        const eventArgs = asset.event.LoadAssetAgentHelperLoadCompleteEventArgs.create(loadedAsset);
        this._loadCompleteEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    /**
     * 派发加载失败事件。
     * @param status 加载状态码。
     * @param errorMessage 错误信息。
     */
    private emitError(status: asset.FLLoadAssetStatus, errorMessage: string): void {
        const eventArgs = asset.event.LoadAssetAgentHelperErrorEventArgs.create(status, errorMessage);
        this._errorEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    /**
     * 将底层错误映射为框架加载状态码。
     * @param error 原始错误对象。
     * @returns 框架层错误状态。
     */
    private mapStatus(error: unknown): asset.FLLoadAssetStatus {
        const message = this.formatError(error).toLowerCase();
        if (message.includes("not found") || message.includes("does not exist")) {
            return asset.FLLoadAssetStatus.NotExist;
        }
        return asset.FLLoadAssetStatus.AssetError;
    }

    /**
     * 格式化错误信息。
     * @param error 原始错误对象。
     * @returns 错误描述字符串。
     */
    private formatError(error: unknown): string {
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }

    /**
     * 将错误包装为包含耗时信息的新错误对象。
     * @param error 原始错误对象。
     * @param startTime 开始时间戳。
     * @returns 带耗时说明的错误对象。
     */
    private withDuration(error: unknown, startTime: number): Error {
        return new Error(`${this.formatError(error)} (after ${Date.now() - startTime} ms)`);
    }
}

