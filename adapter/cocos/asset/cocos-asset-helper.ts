import { Asset, AssetManager, assetManager, ImageAsset, Node, Prefab, resources, Sprite, SpriteFrame, Texture2D } from "cc";
import { asset, Constructor, FCEventHandler, FLEventHandlerType, ReferencePool } from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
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

    /** 资源模块实例，用于节点级资源持有与释放。 */
    assetModule?: asset.IFLAssetModule | null;
}

/**
 * 远程资源加载配置。
 */
export interface CocosRemoteOptions {
    /** 远程资源扩展配置，例如图片后缀。 */
    ext?: string;
}

/**
 * 节点资源绑定参数。
 */
export interface CocosNodeAssetBindingOptions {
    /** 资源绑定槽位名。用于替换同一槽位上的旧资源。 */
    slot?: string;

    /** 显式指定资源作用域。未传入时自动使用节点绑定作用域。 */
    scope?: asset.IAssetScope | string | null;
}

/**
 * 渲染资源绑定参数。
 */
export interface CocosRenderAssetBindingOptions extends CocosNodeAssetBindingOptions {
    /** 目标渲染对象。未传入时默认尝试获取节点上的 `Sprite` 组件。 */
    target?: Record<string, unknown> | null;

    /** 渲染对象上的资源字段名。默认 `spriteFrame`。 */
    propertyName?: string;

    /** 清空渲染资源时写入的值。默认 `null`。 */
    clearValue?: unknown;
}

type CocosNodeAssetBinding = {
    ownedScope: asset.IAssetScope | null;
    destroyHookBound: boolean;
    slotLeaseMap: Map<string, asset.IAssetLease<Object>>;
};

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
    private readonly _nodeBindingMap = new WeakMap<Node, CocosNodeAssetBinding>();
    private _assetModule: asset.IFLAssetModule | null = null;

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
        this._assetModule = options?.assetModule ?? null;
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
     * 设置资源模块实例。
     * @param assetModule 框架资源模块。
     */
    setAssetModule(assetModule: asset.IFLAssetModule | null): void {
        this._assetModule = assetModule;
    }

    /**
     * 获取当前资源诊断历史保留配置。
     * @returns 当前诊断历史保留配置。
     */
    getDiagnosticsRetentionConfig(): asset.IAssetDiagnosticsRetentionConfig {
        return this.requireAssetModule().getDiagnosticsRetentionConfig();
    }

    /**
     * 设置已释放历史记录保留秒数。
     * @param seconds 历史保留秒数；传 `null` 恢复兼容默认行为。
     */
    setDiagnosticsReleasedHistoryRetentionSeconds(seconds: number | null): void {
        this.requireAssetModule().setDiagnosticsReleasedHistoryRetentionSeconds(seconds);
    }

    /**
     * 设置已释放历史记录最大保留数量。
     * @param count 最大历史记录数；传 `null` 恢复兼容默认行为。
     */
    setDiagnosticsMaxReleasedHistoryCount(count: number | null): void {
        this.requireAssetModule().setDiagnosticsMaxReleasedHistoryCount(count);
    }

    /**
     * 设置默认诊断快照是否包含已释放历史记录。
     * @param include 是否默认包含 released history。
     */
    setDiagnosticsDefaultIncludeReleasedHistory(include: boolean): void {
        this.requireAssetModule().setDiagnosticsDefaultIncludeReleasedHistory(include);
    }

    /**
     * 获取指定资源记录的调试信息。
     * 适合项目侧直接查询资源当前状态、owner 与父依赖链。
     * @param assetKey 资源记录 key。
     * @returns 资源记录调试信息，不存在时返回 `null`。
     */
    getAssetRecordInfo(assetKey: string): asset.IAssetRecordInfo | null {
        return this.requireAssetModule().getAssetRecordInfo(assetKey);
    }

    /**
     * 获取指定 bundle 记录的调试信息。
     * @param bundleName bundle 名称。
     * @returns bundle 调试信息，不存在时返回 `null`。
     */
    getBundleRecordInfo(bundleName: string): asset.IBundleRecordInfo | null {
        return this.requireAssetModule().getBundleRecordInfo(bundleName);
    }

    /**
     * 获取指定资源作用域的调试信息。
     * @param scopeId 资源作用域编号。
     * @returns 资源作用域调试信息，不存在时返回 `null`。
     */
    getScopeInfo(scopeId: string): asset.IAssetScopeInfo | null {
        return this.requireAssetModule().getScopeInfo(scopeId);
    }

    /**
     * 导出当前全部资源记录调试信息。
     * @returns 资源记录调试信息列表。
     */
    dumpAssetGraph(): asset.IAssetRecordInfo[] {
        return this.requireAssetModule().dumpAssetGraph();
    }

    /**
     * 导出当前全部 bundle 记录调试信息。
     * @returns bundle 调试信息列表。
     */
    dumpBundleGraph(): asset.IBundleRecordInfo[] {
        return this.requireAssetModule().dumpBundleGraph();
    }

    /**
     * 导出当前资源系统的聚合诊断快照。
     * 适合在项目侧统一打印、上报或落盘分析资源状态。
     * @param options 快照过滤参数。
     * @returns 资源诊断快照。
     */
    dumpDiagnosticsSnapshot(options?: asset.IAssetDiagnosticsSnapshotOptions): asset.IAssetDiagnosticsSnapshot {
        return this.requireAssetModule().dumpDiagnosticsSnapshot(options);
    }

    /**
     * 获取或创建节点绑定作用域。
     * 节点销毁时会自动释放该作用域以及该节点下绑定的所有资源持有关系。
     * @param node 目标节点。
     * @param autoCreate 未绑定时是否自动创建作用域，默认开启。
     * @returns 节点作用域；当未找到且不允许自动创建时返回 `null`。
     */
    bindNodeAssetScope(node: Node, autoCreate = true): asset.IAssetScope | null {
        const binding = this.ensureNodeBinding(node);
        if (binding.ownedScope && !binding.ownedScope.isDisposed) {
            return binding.ownedScope;
        }

        if (!autoCreate) {
            return null;
        }

        const assetModule = this.requireAssetModule();
        binding.ownedScope = assetModule.createAssetScope(`node:${this.resolveNodeName(node)}`);
        return binding.ownedScope;
    }

    /**
     * 释放节点绑定的所有资源并销毁节点作用域。
     * @param node 目标节点。
     * @returns 本次是否存在可释放的绑定信息。
     */
    disposeNodeAssetScope(node: Node): boolean {
        const binding = this._nodeBindingMap.get(node);
        if (!binding) {
            return false;
        }

        const hasLease = binding.slotLeaseMap.size > 0;
        this.releaseNodeLeases(binding);

        const scope = binding.ownedScope;
        binding.ownedScope = null;
        this._nodeBindingMap.delete(node);

        const scopeDisposed = !!scope && !scope.isDisposed && scope.dispose();
        return hasLease || scopeDisposed;
    }

    /**
     * 将已加载资源绑定到节点作用域。
     * 同一节点同一槽位重复赋值时，旧资源会先被释放。
     * @param assetOrKey 已加载资源对象或资源记录 key；传 `null` 表示清空该槽位。
     * @param node 目标节点。
     * @param options 绑定参数。
     * @returns 新建立的资源持有句柄；清空或未找到资源时返回 `null`。
     */
    assignAssetToNode<T extends Object = Object>(assetOrKey: T | string | null, node: Node, options?: CocosNodeAssetBindingOptions): asset.IAssetLease<T> | null {
        const binding = this.ensureNodeBinding(node);
        const slot = options?.slot ?? "default";
        this.releaseSlotLease(binding, slot);

        if (assetOrKey == null) {
            return null;
        }

        const scopeOrId = options?.scope ?? this.bindNodeAssetScope(node, true);
        if (!scopeOrId) {
            throw new FlFrameworkException("Node asset scope is invalid.");
        }

        const lease = this.requireAssetModule().retainLoadedAsset(assetOrKey, scopeOrId);
        if (!lease) {
            return null;
        }

        binding.slotLeaseMap.set(slot, lease as asset.IAssetLease<Object>);
        return lease;
    }

    /**
     * 将资源绑定到节点渲染对象，并自动管理旧资源释放。
     * 默认目标为节点上的 `Sprite.spriteFrame`。
     * @param assetOrKey 已加载资源对象或资源记录 key；传 `null` 表示清空渲染资源。
     * @param node 目标节点。
     * @param options 渲染绑定参数。
     * @returns 新建立的资源持有句柄；清空或未找到资源时返回 `null`。
     */
    assignRenderAsset<T extends Object = Object>(assetOrKey: T | string | null, node: Node, options?: CocosRenderAssetBindingOptions): asset.IAssetLease<T> | null {
        const propertyName = options?.propertyName ?? "spriteFrame";
        const lease = this.assignAssetToNode(assetOrKey, node, {
            slot: options?.slot ?? propertyName,
            scope: options?.scope ?? null
        });
        const target = this.resolveRenderTarget(node, options?.target ?? null);
        target[propertyName] = lease?.asset ?? options?.clearValue ?? null;
        return lease;
    }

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
     * 以回调方式加载远程图片并派生 `SpriteFrame`。
     * 派生资源会注册到框架 ownership 中，后续可直接用于节点资源绑定。
     * @param url 远程图片地址。
     * @param loadAssetCallback 加载完成回调。
     * @param ext 远程资源扩展配置。
     */
    loadRemoteSpriteFrame(url: string, loadAssetCallback: asset.type.FLLoadCompleteCallback, ext?: Object): void {
        const startTime = Date.now();
        void this.loadRemoteSpriteFrameAsync(url, ext)
            .then((spriteFrame) => loadAssetCallback?.(asset.FLAssetHandle.create(spriteFrame, Date.now() - startTime, null)))
            .catch((error: Error) => loadAssetCallback?.(asset.FLAssetHandle.create(null, Date.now() - startTime, error)));
    }

    /**
     * 以 Promise 方式加载远程图片并派生 `SpriteFrame`。
     * @param url 远程图片地址。
     * @param ext 远程资源扩展配置。
     * @returns 注册到框架资源系统中的 `SpriteFrame`。
     */
    async loadRemoteSpriteFrameAsync(url: string, ext?: Object): Promise<SpriteFrame> {
        if (!url) {
            throw new FlFrameworkException("Remote sprite frame url is invalid.");
        }

        const assetModule = this.requireAssetModule();
        const derivedAssetName = this.createRemoteSpriteFrameAssetName(url);
        const cachedSpriteFrame = assetModule.getAsset<SpriteFrame>(derivedAssetName);
        if (cachedSpriteFrame) {
            return cachedSpriteFrame;
        }

        const imageAsset = await assetModule.loadRemoteAsync<ImageAsset>(url, ext);
        const cachedAfterLoad = assetModule.getAsset<SpriteFrame>(derivedAssetName);
        if (cachedAfterLoad) {
            return cachedAfterLoad;
        }

        const { spriteFrame, cleanup } = this.createSpriteFrameFromImageAsset(imageAsset);
        assetModule.registerRuntimeAsset(derivedAssetName, spriteFrame, {
            assetType: SpriteFrame as unknown as Constructor<SpriteFrame>,
            parentAssetOrKey: imageAsset,
            onReleased: cleanup
        });
        return spriteFrame;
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

    private ensureNodeBinding(node: Node): CocosNodeAssetBinding {
        if (!node) {
            throw new FlFrameworkException("Node is invalid.");
        }

        let binding = this._nodeBindingMap.get(node);
        if (!binding) {
            binding = {
                ownedScope: null,
                destroyHookBound: false,
                slotLeaseMap: new Map<string, asset.IAssetLease<Object>>()
            };
            this._nodeBindingMap.set(node, binding);
        }

        this.bindDestroyHook(node, binding);
        return binding;
    }

    private bindDestroyHook(node: Node, binding: CocosNodeAssetBinding): void {
        if (binding.destroyHookBound) {
            return;
        }

        const nodeLike = node as Node & {
            once?: (eventName: string, callback: () => void, target?: unknown) => void;
        };
        const destroyEventName = (Node as typeof Node & { EventType?: { NODE_DESTROYED?: string } }).EventType?.NODE_DESTROYED ?? "node-destroyed";
        if (typeof nodeLike.once === "function") {
            nodeLike.once(destroyEventName, () => {
                this.disposeNodeAssetScope(node);
            }, this);
        }

        binding.destroyHookBound = true;
    }

    private releaseNodeLeases(binding: CocosNodeAssetBinding): void {
        for (const slot of Array.from(binding.slotLeaseMap.keys())) {
            this.releaseSlotLease(binding, slot);
        }
    }

    private releaseSlotLease(binding: CocosNodeAssetBinding, slot: string): void {
        const lease = binding.slotLeaseMap.get(slot);
        if (!lease) {
            return;
        }

        binding.slotLeaseMap.delete(slot);
        lease.release();
    }

    private resolveRenderTarget(node: Node, target: Record<string, unknown> | null): Record<string, unknown> {
        if (target) {
            return target;
        }

        const nodeLike = node as Node & {
            getComponent?: <T>(componentType: Constructor<T>) => T | null;
        };
        const sprite = nodeLike.getComponent?.(Sprite as unknown as Constructor<Sprite>) as unknown as Record<string, unknown> | null | undefined;
        if (!sprite) {
            throw new FlFrameworkException(`Node ${this.resolveNodeName(node)} does not contain Sprite component.`);
        }

        return sprite;
    }

    private createRemoteSpriteFrameAssetName(url: string): string {
        return `remote-sprite-frame:${url}`;
    }

    private createSpriteFrameFromImageAsset(imageAsset: ImageAsset): { cleanup: () => void; spriteFrame: SpriteFrame } {
        const spriteFrameFactory = SpriteFrame as typeof SpriteFrame & {
            createWithImage?: (imageAsset: ImageAsset) => SpriteFrame;
        };
        if (typeof spriteFrameFactory.createWithImage === "function") {
            const spriteFrame = spriteFrameFactory.createWithImage(imageAsset);
            return {
                spriteFrame,
                cleanup: (): void => {
                    const destroyableSpriteFrame = spriteFrame as SpriteFrame & { destroy?: () => void };
                    destroyableSpriteFrame.destroy?.();
                }
            };
        }

        const texture = new Texture2D();
        (texture as Texture2D & { image?: ImageAsset }).image = imageAsset;

        const spriteFrame = new SpriteFrame();
        (spriteFrame as SpriteFrame & { texture?: Texture2D }).texture = texture;

        return {
            spriteFrame,
            cleanup: (): void => {
                const destroyableSpriteFrame = spriteFrame as SpriteFrame & { destroy?: () => void; texture?: Texture2D | null };
                const destroyableTexture = texture as Texture2D & { destroy?: () => void };
                destroyableSpriteFrame.texture = null;
                destroyableTexture.destroy?.();
                destroyableSpriteFrame.destroy?.();
            }
        };
    }

    private resolveNodeName(node: Node): string {
        const nodeName = (node as Node & { name?: string }).name;
        return nodeName || "anonymous-node";
    }

    private requireAssetModule(): asset.IFLAssetModule {
        if (!this._assetModule) {
            throw new FlFrameworkException("Cocos asset helper assetModule is invalid.");
        }

        return this._assetModule;
    }
}
