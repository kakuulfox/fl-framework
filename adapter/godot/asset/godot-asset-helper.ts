import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import {
    AssetAddressOperation,
    createAssetCacheKey,
    createLogicalAddress,
    IAssetAddressResolver,
    LogicalAssetAddressResolver,
    ResolvedAssetAddress
} from "../../common/asset-address-resolver";
import { resolveGodotNode } from "../runtime/godot-native-node-handle";

/**
 * Godot 侧解析后的资源地址。
 */
export interface GodotResolvedAssetAddress extends ResolvedAssetAddress {
    /**
     * Godot 侧可直接使用的资源键，例如 `res://...` 路径。
     */
    resourceKey: string;
}

/**
 * Godot 资源地址解析器。
 */
export type GodotAssetAddressResolver = IAssetAddressResolver<GodotResolvedAssetAddress>;

/**
 * Godot 节点级资源绑定选项。
 */
export interface GodotNodeAssetBindingOptions {
    /** 同一节点上的逻辑槽位名（同一槽位重复绑定会自动释放旧租约），默认 `"default"`。 */
    slot?: string;

    /** 可选显式指定外部作用域；不传则使用该节点专属作用域。 */
    scope?: fl.asset.IAssetScope | string | null;
}

/**
 * Godot 资源桥接接口。
 */
export interface GodotAssetBridge {
    /**
     * 加载普通资源。
     * @param address 解析后的资源地址。
     * @param assetType 资源类型。
     * @param onProgress 可选加载进度回调 `[0, 1]`。
     * @returns 资源对象。
     */
    loadAsset<T>(
        address: GodotResolvedAssetAddress,
        assetType: fl.Constructor<T>,
        onProgress?: (progress: number) => void
    ): Promise<T>;

    /**
     * 加载场景或预制体资源。
     * @param address 解析后的资源地址。
     * @param onProgress 可选加载进度回调 `[0, 1]`。
     * @returns 资源对象。
     */
    loadPrefab(
        address: GodotResolvedAssetAddress,
        onProgress?: (progress: number) => void
    ): Promise<Object>;

    /**
     * 加载资源包或资源分组。
     * @param address 解析后的资源地址。
     * @returns 资源包对象。
     */
    loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T>;

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @param ext 扩展参数。
     * @returns 远程资源对象。
     */
    loadRemote<T>(url: string, ext?: Object): Promise<T>;
}

/**
 * Godot 资源桥接钩子集合。
 * 项目侧如果不想单独实现完整类，也可以只按需注入部分方法。
 */
export interface GodotAssetBridgeHooks {
    /**
     * 加载普通资源。
     * @param address 解析后的资源地址。
     * @param assetType 资源类型。
     * @param onProgress 可选加载进度回调。
     * @returns 资源对象。
     */
    loadAsset?<T>(
        address: GodotResolvedAssetAddress,
        assetType: fl.Constructor<T>,
        onProgress?: (progress: number) => void
    ): Promise<T>;

    /**
     * 加载场景或预制体资源。
     * @param address 解析后的资源地址。
     * @param onProgress 可选加载进度回调。
     * @returns 场景或预制体对象。
     */
    loadPrefab?(
        address: GodotResolvedAssetAddress,
        onProgress?: (progress: number) => void
    ): Promise<Object>;

    /**
     * 加载资源包或资源分组。
     * @param address 解析后的资源地址。
     * @returns 分组对象。
     */
    loadBundle?<T>(address: GodotResolvedAssetAddress): Promise<T>;

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @param ext 扩展参数。
     * @returns 远程资源对象。
     */
    loadRemote?<T>(url: string, ext?: Object): Promise<T>;
}

/**
 * Godot 缺失资源桥接实现时的上下文。
 */
export interface GodotMissingAssetBridgeContext {
    /**
     * 当前资源操作类型。
     */
    operation: AssetAddressOperation | "remote";

    /**
     * 解析后的资源地址。
     * 远程资源操作时为空。
     */
    address?: GodotResolvedAssetAddress;

    /**
     * 远程资源地址。
     */
    url?: string;
}

/**
 * Godot 缺失资源桥接实现时的错误消息工厂。
 */
export type GodotMissingAssetBridgeMessageFactory = (context: GodotMissingAssetBridgeContext) => string | Error;

/**
 * Godot 资源辅助器初始化参数。
 */
export interface GodotAssetHelperOptions {
    /**
     * Godot 资源桥接实现。
     * 既可以传完整桥接对象，也可以传部分钩子集合。
     */
    bridge?: GodotAssetBridge | GodotAssetBridgeHooks;

    /**
     * 统一资源语义解析器。
     */
    addressResolver?: GodotAssetAddressResolver;

    /**
     * 可选绑定的资源模块实例（用于支持 `bindNodeAssetScope` 与 `assignAssetToNode`）。
     */
    assetModule?: fl.asset.IFLAssetModule | null;

    /**
     * 缺失桥接实现时的错误消息工厂。
     */
    missingBridgeMessageFactory?: GodotMissingAssetBridgeMessageFactory;
}

/** Godot 默认资源地址解析器参数。 */
export interface DefaultGodotAssetAddressResolverOptions {
    /**
     * 是否从资源路径中移除重复的包名前缀。
     * `bundleName: "entity", assetName: "entity/hero"` resolves to `entity/hero`.
     */
    stripPackagePrefixFromAssetPath?: boolean;
}

type NodeBindingRecord = {
    ownedScope: fl.asset.IAssetScope | null;
    slotLeaseMap: Map<string, fl.asset.IAssetLease<Object>>;
    cleanupSignalDisconnects: Array<() => void>;
};

/**
 * Godot 默认资源地址解析器。
 */
export class DefaultGodotAssetAddressResolver implements GodotAssetAddressResolver {
    private readonly _logicalAddressResolver = new LogicalAssetAddressResolver();

    constructor(private readonly _options: DefaultGodotAssetAddressResolverOptions = {}) {
    }

    resolve(request: { bundleName: string; assetName: string; operation: AssetAddressOperation }): GodotResolvedAssetAddress {
        const resolved = this.normalizeResolvedAddress(this._logicalAddressResolver.resolve(request));
        return {
            ...resolved,
            resourceKey: resolved.logicalAddress
        };
    }

    private normalizeResolvedAddress(address: ResolvedAssetAddress): ResolvedAssetAddress {
        if (this._options.stripPackagePrefixFromAssetPath === false) {
            return address;
        }

        const prefix = `${address.packageName}/`;
        if (!address.assetPath.startsWith(prefix)) {
            return address;
        }

        const assetPath = address.assetPath.slice(prefix.length);
        return {
            ...address,
            assetPath,
            logicalAddress: createLogicalAddress(address.packageName, assetPath),
            cacheKey: createAssetCacheKey(address.packageName, assetPath)
        };
    }
}

/**
 * Godot 可配置资源桥接适配器。
 * 用于把部分桥接钩子补齐为完整 `GodotAssetBridge`。
 */
export class ConfigurableGodotAssetBridge implements GodotAssetBridge {
    constructor(
        private readonly _hooks: GodotAssetBridgeHooks = {},
        private readonly _missingBridgeMessageFactory?: GodotMissingAssetBridgeMessageFactory
    ) {
    }

    loadAsset<T>(
        address: GodotResolvedAssetAddress,
        assetType: fl.Constructor<T>,
        onProgress?: (progress: number) => void
    ): Promise<T> {
        if (this._hooks.loadAsset) {
            return this._hooks.loadAsset(address, assetType, onProgress);
        }

        return Promise.reject(this.createMissingBridgeError({
            operation: "asset",
            address
        }));
    }

    loadPrefab(
        address: GodotResolvedAssetAddress,
        onProgress?: (progress: number) => void
    ): Promise<Object> {
        if (this._hooks.loadPrefab) {
            return this._hooks.loadPrefab(address, onProgress);
        }

        return Promise.reject(this.createMissingBridgeError({
            operation: "prefab",
            address
        }));
    }

    loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T> {
        if (this._hooks.loadBundle) {
            return this._hooks.loadBundle(address);
        }

        return Promise.reject(this.createMissingBridgeError({
            operation: "bundle",
            address
        }));
    }

    loadRemote<T>(url: string, ext?: Object): Promise<T> {
        if (this._hooks.loadRemote) {
            return this._hooks.loadRemote(url, ext);
        }

        return Promise.reject(this.createMissingBridgeError({
            operation: "remote",
            url
        }));
    }

    private createMissingBridgeError(context: GodotMissingAssetBridgeContext): Error {
        const message = this._missingBridgeMessageFactory?.(context);
        if (message instanceof Error) {
            return message;
        }

        if (typeof message === "string" && message.length > 0) {
            return new Error(message);
        }

        if (context.operation === "remote") {
            return new Error(`GodotAssetHelper 缺少 remote 桥接实现: ${context.url}.`);
        }

        return new Error(`GodotAssetHelper 缺少 ${context.operation} 桥接实现: ${context.address?.resourceKey}.`);
    }
}

export class GodotAssetHelper implements fl.asset.IFLLoadAssetAgentHelper {
    private readonly _updateEventHandler = new fl.FCEventHandler<fl.asset.event.LoadAssetAgentHelperUpdateEventArgs>();
    private readonly _loadCompleteEventHandler = new fl.FCEventHandler<fl.asset.event.LoadAssetAgentHelperLoadCompleteEventArgs>();
    private readonly _errorEventHandler = new fl.FCEventHandler<fl.asset.event.LoadAssetAgentHelperErrorEventArgs>();
    private readonly _bridge: GodotAssetBridge;
    private readonly _addressResolver: GodotAssetAddressResolver;
    private _assetModule: fl.asset.IFLAssetModule | null = null;
    private _nodeBindingMap = new WeakMap<Object, NodeBindingRecord>();

    constructor(options?: GodotAssetHelperOptions | GodotAssetBridge) {
        const directBridge = options;
        if (this.isBridge(directBridge)) {
            this._bridge = directBridge;
            this._addressResolver = new DefaultGodotAssetAddressResolver();
            return;
        }

        const helperOptions = options as GodotAssetHelperOptions | undefined;
        this._bridge = this.resolveBridge(helperOptions);
        this._addressResolver = helperOptions?.addressResolver ?? new DefaultGodotAssetAddressResolver();
        this._assetModule = helperOptions?.assetModule ?? null;
    }

    LoadAssetAgentHelperUpdate: fl.FLEventHandlerType<fl.asset.event.LoadAssetAgentHelperUpdateEventArgs> = {
        add: (handler) => this._updateEventHandler.subscribe(handler),
        remove: (handler) => this._updateEventHandler.unsubscribe(handler)
    };

    LoadAssetAgentHelperLoadComplete: fl.FLEventHandlerType<fl.asset.event.LoadAssetAgentHelperLoadCompleteEventArgs> = {
        add: (handler) => this._loadCompleteEventHandler.subscribe(handler),
        remove: (handler) => this._loadCompleteEventHandler.unsubscribe(handler)
    };

    LoadAssetAgentHelperError: fl.FLEventHandlerType<fl.asset.event.LoadAssetAgentHelperErrorEventArgs> = {
        add: (handler) => this._errorEventHandler.subscribe(handler),
        remove: (handler) => this._errorEventHandler.unsubscribe(handler)
    };

    /**
     * 绑定框架资源模块，以启用节点级作用域与租约自动释放能力。
     * @param assetModule 资源模块实例。
     */
    bindAssetModule(assetModule: fl.asset.IFLAssetModule | null): void {
        this._assetModule = assetModule;
    }

    /**
     * 获取或创建绑定在目标 Godot 节点上的专属资源作用域。
     * 仅在节点真正销毁（`predelete` 或 `tree_exited` 且 `is_queued_for_deletion()` 为真）时自动释放，
     * 普通对象池回收触发的 `remove_child` 不会误释放节点绑定的资源。
     * @param nodeOrHandle Godot 节点或句柄。
     * @param autoCreate 未绑定时是否自动创建，默认 `true`。
     * @returns 节点专属作用域或 `null`。
     */
    bindNodeAssetScope(nodeOrHandle: Object, autoCreate = true): fl.asset.IAssetScope | null {
        const target = this.resolveBindingTarget(nodeOrHandle);
        const binding = this.ensureNodeBinding(target);
        if (binding.ownedScope && !binding.ownedScope.isDisposed) {
            return binding.ownedScope;
        }

        if (!autoCreate) {
            return null;
        }

        const assetModule = this.requireAssetModule();
        const nodeName = (target as { name?: string }).name || "GodotNode";
        binding.ownedScope = assetModule.createAssetScope(`godot-node:${nodeName}`);
        return binding.ownedScope;
    }

    /**
     * 主动释放节点绑定的全部资源租约并销毁其专属作用域。
     * @param nodeOrHandle Godot 节点或句柄。
     * @returns 本次是否存在可释放的租约或作用域。
     */
    disposeNodeAssetScope(nodeOrHandle: Object): boolean {
        if (!nodeOrHandle || typeof nodeOrHandle !== "object") {
            return false;
        }
        const target = this.resolveBindingTarget(nodeOrHandle);
        const binding = this._nodeBindingMap.get(target);
        if (!binding) {
            return false;
        }

        const hasLease = binding.slotLeaseMap.size > 0;
        for (const lease of binding.slotLeaseMap.values()) {
            if (!lease.isReleased) {
                lease.release();
            }
        }
        binding.slotLeaseMap.clear();

        for (const disconnect of binding.cleanupSignalDisconnects) {
            try {
                disconnect();
            } catch {
            }
        }
        binding.cleanupSignalDisconnects.length = 0;

        const scope = binding.ownedScope;
        binding.ownedScope = null;
        this._nodeBindingMap.delete(target);

        const scopeDisposed = Boolean(scope && !scope.isDisposed && scope.dispose());
        return hasLease || scopeDisposed;
    }

    /**
     * 将已加载资源绑定到指定 Godot 节点槽位（同槽位重复赋值自动释放旧租约）。
     * @param assetOrKey 资源实例或资源键；传 `null` 清空该槽位。
     * @param nodeOrHandle Godot 节点或句柄。
     * @param options 槽位与作用域选项。
     * @returns 资源持有句柄或 `null`。
     */
    assignAssetToNode<T extends Object = Object>(
        assetOrKey: T | string | null,
        nodeOrHandle: Object,
        options?: GodotNodeAssetBindingOptions
    ): fl.asset.IAssetLease<T> | null {
        const target = this.resolveBindingTarget(nodeOrHandle);
        const binding = this.ensureNodeBinding(target);
        const slot = options?.slot ?? "default";
        const previousLease = binding.slotLeaseMap.get(slot);
        if (previousLease) {
            binding.slotLeaseMap.delete(slot);
            if (!previousLease.isReleased) {
                previousLease.release();
            }
        }

        if (assetOrKey == null) {
            return null;
        }

        const scopeOrId = options?.scope ?? this.bindNodeAssetScope(target, true);
        if (!scopeOrId) {
            throw new FlFrameworkException("Godot node asset scope is invalid.");
        }

        const lease = this.requireAssetModule().retainLoadedAsset(assetOrKey, scopeOrId);
        if (!lease) {
            return null;
        }

        binding.slotLeaseMap.set(slot, lease as fl.asset.IAssetLease<Object>);
        return lease;
    }

    loadAsset<T>(bundleName: string, assetName: string, assetType: fl.Constructor<T>, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback): void {
        void this.loadAssetAsync(bundleName, assetName, assetType)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error: Error) => loadAssetCallback?.(fl.asset.FLAssetHandle.create<T>(null, 0, error)));
    }

    async loadAssetAsync<T>(bundleName: string, assetName: string, assetType: fl.Constructor<T>): Promise<fl.asset.FLAssetHandle<T>> {
        return this.wrapAssetLoad(fl.asset.FLLoadAssetProgressType.LoadAsset, async (reportProgress) => {
            const address = this.resolveAddress(bundleName, assetName, "asset");
            return this._bridge.loadAsset<T>(address, assetType, reportProgress);
        });
    }

    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback): void {
        void this.loadPrefabAsync(bundleName, assetName)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error: Error) => loadAssetCallback?.(fl.asset.FLAssetHandle.create<Object>(null, 0, error)));
    }

    async loadPrefabAsync(bundleName: string, assetName: string): Promise<fl.asset.FLAssetHandle> {
        return this.wrapAssetLoad(fl.asset.FLLoadAssetProgressType.LoadAsset, async (reportProgress) => {
            const address = this.resolveAddress(bundleName, assetName, "prefab");
            return this._bridge.loadPrefab(address, reportProgress);
        });
    }

    loadRemote<T>(url: string, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback, ext?: Object): void {
        const startTime = Date.now();
        void this.loadRemoteAsync<T>(url, ext)
            .then((remoteAsset) => loadAssetCallback?.(fl.asset.FLAssetHandle.create<T>(remoteAsset as Object, Date.now() - startTime, null)))
            .catch((error: Error) => loadAssetCallback?.(fl.asset.FLAssetHandle.create<T>(null, Date.now() - startTime, error)));
    }

    async loadRemoteAsync<T>(url: string, ext?: Object): Promise<T> {
        const startTime = Date.now();
        this.emitUpdate(fl.asset.FLLoadAssetProgressType.LoadAsset, 0);

        try {
            const remoteAsset = await this._bridge.loadRemote<T>(url, ext);
            this.emitUpdate(fl.asset.FLLoadAssetProgressType.LoadAsset, 1);
            this.emitLoadComplete(remoteAsset as Object);
            return remoteAsset;
        } catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }

    loadBundle(bundleName: string, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback): void {
        const startTime = Date.now();
        void this.loadBundleAsync(bundleName)
            .then((bundle) => loadAssetCallback?.(fl.asset.FLAssetHandle.create(bundle as Object, Date.now() - startTime, null)))
            .catch((error: Error) => loadAssetCallback?.(fl.asset.FLAssetHandle.create(null, Date.now() - startTime, error)));
    }

    async loadBundleAsync<T>(bundleName: string): Promise<T> {
        const startTime = Date.now();
        this.emitUpdate(fl.asset.FLLoadAssetProgressType.LoadBundle, 0);

        try {
            const address = this.resolveAddress(bundleName, bundleName, "bundle");
            const bundle = await this._bridge.loadBundle<T>(address);
            this.emitUpdate(fl.asset.FLLoadAssetProgressType.LoadBundle, 1);
            this.emitLoadComplete(bundle as Object);
            return bundle;
        } catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }

    private resolveAddress(bundleName: string, assetName: string, operation: AssetAddressOperation): GodotResolvedAssetAddress {
        return this._addressResolver.resolve({
            bundleName,
            assetName,
            operation
        });
    }

    private resolveBridge(options?: GodotAssetHelperOptions): GodotAssetBridge {
        const bridge = options?.bridge;
        if (this.isBridge(bridge)) {
            return bridge;
        }

        return new ConfigurableGodotAssetBridge(bridge, options?.missingBridgeMessageFactory);
    }

    private async wrapAssetLoad<T>(
        progressType: fl.asset.FLLoadAssetProgressType,
        runner: (reportProgress: (progress: number) => void) => Promise<T>
    ): Promise<fl.asset.FLAssetHandle<T>> {
        const startTime = Date.now();
        this.emitUpdate(progressType, 0);

        try {
            const loadedAsset = await runner((progress) => {
                if (progress > 0 && progress < 1) {
                    this.emitUpdate(progressType, progress);
                }
            });
            const duration = Date.now() - startTime;
            this.emitUpdate(progressType, 1);
            this.emitLoadComplete(loadedAsset as Object);
            return fl.asset.FLAssetHandle.create<T>(loadedAsset as Object, duration, null);
        } catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }

    private requireAssetModule(): fl.asset.IFLAssetModule {
        const resolved = this._assetModule ?? fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
        if (!resolved) {
            throw new FlFrameworkException("GodotAssetHelper requires FLAssetModule to manage node asset scopes.");
        }
        return resolved;
    }

    private resolveBindingTarget(nodeOrHandle: Object): Object {
        if (!nodeOrHandle || typeof nodeOrHandle !== "object") {
            throw new FlFrameworkException("Godot node for asset scope binding is invalid.");
        }
        return resolveGodotNode(nodeOrHandle) ?? nodeOrHandle;
    }

    private ensureNodeBinding(target: Object): NodeBindingRecord {
        let existing = this._nodeBindingMap.get(target);
        if (existing) {
            return existing;
        }

        const record: NodeBindingRecord = {
            ownedScope: null,
            slotLeaseMap: new Map(),
            cleanupSignalDisconnects: []
        };
        this._nodeBindingMap.set(target, record);

        const onPredelete = (): void => {
            this.disposeNodeAssetScope(target);
        };
        const onTreeExited = (): void => {
            const candidate = target as {
                is_queued_for_deletion?: () => boolean;
                isQueuedForDeletion?: () => boolean;
            };
            const deleting = candidate.is_queued_for_deletion?.() === true || candidate.isQueuedForDeletion?.() === true;
            if (deleting) {
                this.disposeNodeAssetScope(target);
            }
        };

        const predeleteOff = connectNodeLifecycleSignal(target, "predelete", onPredelete);
        if (predeleteOff) {
            record.cleanupSignalDisconnects.push(predeleteOff);
        }
        const treeExitedOff = connectNodeLifecycleSignal(target, "tree_exited", onTreeExited)
            ?? connectNodeLifecycleSignal(target, "treeExited", onTreeExited);
        if (treeExitedOff) {
            record.cleanupSignalDisconnects.push(treeExitedOff);
        }

        return record;
    }

    private emitUpdate(type: fl.asset.FLLoadAssetProgressType, progress: number): void {
        const eventArgs = fl.asset.event.LoadAssetAgentHelperUpdateEventArgs.create(type, progress);
        this._updateEventHandler.fire(this, eventArgs);
        fl.ReferencePool.release(eventArgs);
    }

    private emitLoadComplete(loadedAsset: Object): void {
        const eventArgs = fl.asset.event.LoadAssetAgentHelperLoadCompleteEventArgs.create(loadedAsset);
        this._loadCompleteEventHandler.fire(this, eventArgs);
        fl.ReferencePool.release(eventArgs);
    }

    private emitError(status: fl.asset.FLLoadAssetStatus, errorMessage: string): void {
        const eventArgs = fl.asset.event.LoadAssetAgentHelperErrorEventArgs.create(status, errorMessage);
        this._errorEventHandler.fire(this, eventArgs);
        fl.ReferencePool.release(eventArgs);
    }

    private mapStatus(error: unknown): fl.asset.FLLoadAssetStatus {
        const message = this.formatError(error).toLowerCase();
        if (message.includes("not found") || message.includes("does not exist")) {
            return fl.asset.FLLoadAssetStatus.NotExist;
        }
        return fl.asset.FLLoadAssetStatus.AssetError;
    }

    private formatError(error: unknown): string {
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }

    private withDuration(error: unknown, startTime: number): Error {
        return new Error(`${this.formatError(error)} (after ${Date.now() - startTime} ms)`);
    }

    private isBridge(value: unknown): value is GodotAssetBridge {
        const candidate = value as Partial<GodotAssetBridge> | null | undefined;
        return typeof candidate?.loadAsset === "function"
            && typeof candidate.loadPrefab === "function"
            && typeof candidate.loadBundle === "function"
            && typeof candidate.loadRemote === "function";
    }
}

function connectNodeLifecycleSignal(target: Object, signalName: string, listener: () => void): (() => void) | null {
    const signalProp = (target as Record<string, { connect?: (fn: () => void) => void; disconnect?: (fn: () => void) => void } | undefined>)[signalName];
    if (typeof signalProp?.connect === "function") {
        signalProp.connect(listener);
        return () => signalProp.disconnect?.(listener);
    }

    const emitter = target as {
        connect?: (sig: string, fn: () => void) => void;
        disconnect?: (sig: string, fn: () => void) => void;
    };
    if (typeof emitter.connect === "function") {
        try {
            emitter.connect(signalName, listener);
            return () => emitter.disconnect?.(signalName, listener);
        } catch {
            return null;
        }
    }

    return null;
}
