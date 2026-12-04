import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import {
    GodotResourceLoaderHost,
    GodotThreadLoadStatus,
    resolveGodotResourceLoader
} from "../runtime/godot-host-registry";
import { GodotAssetBridge, GodotResolvedAssetAddress } from "./godot-asset-helper";

/**
 * Resolves a Godot type hint for a framework resource request.
 */
export type GodotResourceTypeHintResolver = <T>(address: GodotResolvedAssetAddress, assetType?: fl.Constructor<T>) => string | undefined;

/**
 * Loads a logical Godot bundle or resource group.
 */
export type GodotResourceLoaderBundleResolver = <T>(address: GodotResolvedAssetAddress) => T | Promise<T>;

/**
 * Loads a remote resource through project-owned Godot networking nodes.
 */
export type GodotResourceLoaderRemoteLoader = <T>(url: string, ext?: Object) => T | Promise<T>;

/**
 * Godot 默认 ResourceLoader 资源桥接配置。
 */
export interface GodotResourceLoaderAssetBridgeOptions {
    /**
     * 可选注入的纯 JS `ResourceLoader` 宿主对象；未传时通过 `resolveGodotResourceLoader` 惰性解析。
     */
    resourceLoader?: GodotResourceLoaderHost;

    /**
     * `loadAsset` 默认使用的 Godot 类型提示。
     */
    defaultTypeHint?: string;

    /**
     * `loadPrefab` 使用的 Godot 类型提示，默认是 `PackedScene`。
     */
    prefabTypeHint?: string;

    /**
     * 默认 `loadBundle` 回退逻辑使用的 Godot 类型提示。
     */
    bundleTypeHint?: string;

    /**
     * Godot ResourceLoader 缓存模式枚举值（例如 `CACHE_MODE_IGNORE=0`、`CACHE_MODE_REUSE=1`、`CACHE_MODE_REPLACE=2`）。
     */
    cacheMode?: number;

    /**
     * 可选的动态 Godot 类型提示解析器。
     */
    typeHintResolver?: GodotResourceTypeHintResolver;

    /**
     * 可选的项目自定义 bundle 解析器。
     */
    bundleResolver?: GodotResourceLoaderBundleResolver;

    /**
     * 可选的项目自定义远程资源加载器。
     */
    remoteLoader?: GodotResourceLoaderRemoteLoader;

    /**
     * 是否在 `load` 前调用 `exists` / `has_cached` 做存在性校验。
     */
    validateExists?: boolean;

    /**
     * 是否优先使用 Godot 4 后台多线程加载（`load_threaded_request` + `load_threaded_get_status` 异步轮询 + `load_threaded_get`）。
     * 开启后可避免大场景/大贴图在 Steam PC 主线程同步反序列化引发掉帧或音频爆音；若宿主未暴露多线程接口则自动无缝回退至同步 `load`。
     */
    useThreadedLoad?: boolean;

    /**
     * 传给 `load_threaded_request` 的 `use_sub_threads` 参数，默认 `false`（Godot 官方推荐常规单后台线程加载稳定性更高）。
     */
    useSubThreads?: boolean;

    /**
     * 后台多线程加载状态轮询间隔毫秒数，默认 `16`。
     */
    threadedPollIntervalMs?: number;

    /**
     * 可选自定义轮询调度器（用于无 `setTimeout` 的精简 JS 宿主或测试帧驱动）。
     */
    schedulePoll?: (callback: () => void, delayMs: number) => void;
}

type PendingThreadedJob = {
    promise: Promise<Object>;
    listeners: Set<(progress: number) => void>;
};

/**
 * Default Godot asset bridge backed by an injected or ambient JS `ResourceLoader` (zero `"godot"` module dependency).
 * Supports both synchronous `load` and non-blocking `load_threaded_request` polling with progress callbacks.
 */
export class GodotResourceLoaderAssetBridge implements GodotAssetBridge {
    private readonly _inflightThreadedJobs = new Map<string, PendingThreadedJob>();

    /**
     * Creates a ResourceLoader-backed asset bridge.
     * @param _options Bridge options.
     */
    constructor(private readonly _options: GodotResourceLoaderAssetBridgeOptions = {}) {
    }

    async loadAsset<T>(
        address: GodotResolvedAssetAddress,
        assetType: fl.Constructor<T>,
        onProgress?: (progress: number) => void
    ): Promise<T> {
        return this.loadResourceAsync<T>(address, this.resolveTypeHint(address, assetType), onProgress);
    }

    async loadPrefab(
        address: GodotResolvedAssetAddress,
        onProgress?: (progress: number) => void
    ): Promise<Object> {
        const resource = await this.loadResourceAsync<Object>(address, this._options.prefabTypeHint ?? "PackedScene", onProgress);
        if (!isPackedSceneLike(resource)) {
            throw new FlFrameworkException(`Godot ResourceLoader loaded "${address.resourceKey}", but it is not a PackedScene.`);
        }
        return resource;
    }

    async loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T> {
        if (this._options.bundleResolver) {
            return this._options.bundleResolver<T>(address);
        }

        return this.loadResourceAsync<T>(address, this._options.bundleTypeHint);
    }

    async loadRemote<T>(url: string, ext?: Object): Promise<T> {
        if (this._options.remoteLoader) {
            return this._options.remoteLoader<T>(url, ext);
        }

        throw new FlFrameworkException(`GodotResourceLoaderAssetBridge requires remoteLoader to load remote resource "${url}".`);
    }

    private async loadResourceAsync<T>(
        address: GodotResolvedAssetAddress,
        typeHint?: string,
        onProgress?: (progress: number) => void
    ): Promise<T> {
        const loader = resolveGodotResourceLoader(this._options.resourceLoader);
        if (this._options.validateExists && !checkResourceExists(loader, address.resourceKey, typeHint)) {
            throw new FlFrameworkException(`Godot resource does not exist: ${address.resourceKey}.`);
        }

        if (this._options.useThreadedLoad && supportsThreadedLoader(loader)) {
            return (await this.loadThreadedResource(loader, address.resourceKey, typeHint, onProgress)) as T;
        }

        const resource = this.loadWithCacheMode<Object>(loader, address.resourceKey, typeHint);
        if (!resource) {
            throw new FlFrameworkException(`Godot ResourceLoader failed to load: ${address.resourceKey}.`);
        }
        return resource as T;
    }

    private loadThreadedResource(
        loader: GodotResourceLoaderHost,
        resourceKey: string,
        typeHint?: string,
        onProgress?: (progress: number) => void
    ): Promise<Object> {
        const existing = this._inflightThreadedJobs.get(resourceKey);
        if (existing) {
            if (onProgress) {
                existing.listeners.add(onProgress);
            }
            return existing.promise;
        }

        const listeners = new Set<(progress: number) => void>();
        if (onProgress) {
            listeners.add(onProgress);
        }

        const requestFn = (loader.load_threaded_request ?? loader.loadThreadedRequest)!.bind(loader);
        const statusFn = (loader.load_threaded_get_status ?? loader.loadThreadedGetStatus)!.bind(loader);
        const getFn = (loader.load_threaded_get ?? loader.loadThreadedGet)!.bind(loader);

        const pollIntervalMs = Math.max(1, Math.floor(this._options.threadedPollIntervalMs ?? 16));
        const schedule = this._options.schedulePoll ?? defaultSchedulePoll;

        const promise = new Promise<Object>((resolve, reject) => {
            let errCode: number;
            try {
                errCode = this._options.cacheMode === undefined
                    ? requestFn(resourceKey, typeHint ?? "", Boolean(this._options.useSubThreads))
                    : requestFn(resourceKey, typeHint ?? "", Boolean(this._options.useSubThreads), Number(this._options.cacheMode));
            } catch (error) {
                reject(error);
                return;
            }

            if (typeof errCode === "number" && errCode !== 0) {
                reject(new FlFrameworkException(`Godot load_threaded_request failed for "${resourceKey}" with Error code ${errCode}.`));
                return;
            }

            const progressHolder: number[] = [0];
            let lastReportedProgress = -1;

            const pollStep = (): void => {
                try {
                    progressHolder[0] = 0;
                    const status = statusFn(resourceKey, progressHolder);
                    const rawProgress = typeof progressHolder[0] === "number" && Number.isFinite(progressHolder[0])
                        ? Math.max(0, Math.min(1, progressHolder[0]))
                        : 0;

                    if (status === GodotThreadLoadStatus.InProgress) {
                        if (rawProgress !== lastReportedProgress) {
                            lastReportedProgress = rawProgress;
                            for (const fn of listeners) {
                                fn(rawProgress);
                            }
                        }
                        schedule(pollStep, pollIntervalMs);
                        return;
                    }

                    if (status === GodotThreadLoadStatus.Loaded) {
                        const loaded = getFn(resourceKey);
                        if (!loaded) {
                            reject(new FlFrameworkException(`Godot load_threaded_get returned null for "${resourceKey}".`));
                            return;
                        }
                        resolve(loaded);
                        return;
                    }

                    reject(
                        new FlFrameworkException(
                            `Godot threaded resource load failed for "${resourceKey}" (status=${status}).`
                        )
                    );
                } catch (error) {
                    reject(error);
                }
            };

            pollStep();
        }).finally(() => {
            this._inflightThreadedJobs.delete(resourceKey);
            listeners.clear();
        });

        this._inflightThreadedJobs.set(resourceKey, { promise, listeners });
        return promise;
    }

    private loadWithCacheMode<T = Object>(
        loader: GodotResourceLoaderHost,
        resourceKey: string,
        typeHint?: string
    ): T | null {
        if (this._options.cacheMode === undefined) {
            return loader.load<T>(resourceKey, typeHint ?? "");
        }

        return loader.load<T>(resourceKey, typeHint ?? "", Number(this._options.cacheMode));
    }

    private resolveTypeHint<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>): string | undefined {
        return this._options.typeHintResolver?.(address, assetType)
            ?? this._options.defaultTypeHint;
    }
}

function supportsThreadedLoader(loader: GodotResourceLoaderHost): boolean {
    const hasRequest = typeof loader.load_threaded_request === "function" || typeof loader.loadThreadedRequest === "function";
    const hasStatus = typeof loader.load_threaded_get_status === "function" || typeof loader.loadThreadedGetStatus === "function";
    const hasGet = typeof loader.load_threaded_get === "function" || typeof loader.loadThreadedGet === "function";
    return hasRequest && hasStatus && hasGet;
}

function defaultSchedulePoll(callback: () => void, delayMs: number): void {
    if (typeof globalThis.setTimeout === "function") {
        globalThis.setTimeout(callback, delayMs);
        return;
    }
    void Promise.resolve().then(callback);
}

function checkResourceExists(loader: GodotResourceLoaderHost, resourceKey: string, typeHint?: string): boolean {
    if (typeof loader.exists === "function") {
        return loader.exists(resourceKey, typeHint ?? "");
    }
    if (typeof loader.has_cached === "function") {
        return loader.has_cached(resourceKey);
    }
    if (typeof loader.hasCached === "function") {
        return loader.hasCached(resourceKey);
    }
    return true;
}

function isPackedSceneLike(value: unknown): boolean {
    return typeof (value as { instantiate?: unknown } | null | undefined)?.instantiate === "function";
}
