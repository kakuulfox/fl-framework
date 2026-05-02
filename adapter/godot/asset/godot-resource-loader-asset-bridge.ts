import { Resource, ResourceLoader } from "godot";
import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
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
     * Godot ResourceLoader 缓存模式。
     */
    cacheMode?: ResourceLoader.CacheMode | number;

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
     * 是否在 `load` 前调用 `ResourceLoader.exists` 做存在性校验。
     */
    validateExists?: boolean;
}

/**
 * Default Godot asset bridge backed by GodotJS `ResourceLoader`.
 */
export class GodotResourceLoaderAssetBridge implements GodotAssetBridge {
    /**
     * Creates a ResourceLoader-backed asset bridge.
     * @param _options Bridge options.
     */
    constructor(private readonly _options: GodotResourceLoaderAssetBridgeOptions = {}) {
    }

    async loadAsset<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>): Promise<T> {
        return this.loadResource<T>(address, this.resolveTypeHint(address, assetType));
    }

    async loadPrefab(address: GodotResolvedAssetAddress): Promise<Object> {
        const resource = this.loadResource<Object>(address, this._options.prefabTypeHint ?? "PackedScene");
        if (!isPackedSceneLike(resource)) {
            throw new FlFrameworkException(`Godot ResourceLoader loaded "${address.resourceKey}", but it is not a PackedScene.`);
        }
        return resource;
    }

    async loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T> {
        if (this._options.bundleResolver) {
            return this._options.bundleResolver<T>(address);
        }

        return this.loadResource<T>(address, this._options.bundleTypeHint);
    }

    async loadRemote<T>(url: string, ext?: Object): Promise<T> {
        if (this._options.remoteLoader) {
            return this._options.remoteLoader<T>(url, ext);
        }

        throw new FlFrameworkException(`GodotResourceLoaderAssetBridge requires remoteLoader to load remote resource "${url}".`);
    }

    private loadResource<T>(address: GodotResolvedAssetAddress, typeHint?: string): T {
        if (this._options.validateExists && !ResourceLoader.exists(address.resourceKey, typeHint ?? "")) {
            throw new FlFrameworkException(`Godot resource does not exist: ${address.resourceKey}.`);
        }

        const resource = this.loadWithCacheMode<Resource>(address.resourceKey, typeHint);
        if (!resource) {
            throw new FlFrameworkException(`Godot ResourceLoader failed to load: ${address.resourceKey}.`);
        }
        return resource as T;
    }

    private loadWithCacheMode<T extends Resource>(resourceKey: string, typeHint?: string): T | null {
        if (this._options.cacheMode === undefined) {
            return ResourceLoader.load<T>(resourceKey, typeHint ?? "");
        }

        return ResourceLoader.load<T>(resourceKey, typeHint ?? "", this._options.cacheMode);
    }

    private resolveTypeHint<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>): string | undefined {
        return this._options.typeHintResolver?.(address, assetType)
            ?? this._options.defaultTypeHint;
    }
}

function isPackedSceneLike(value: unknown): boolean {
    return typeof (value as { instantiate?: unknown } | null | undefined)?.instantiate === "function";
}
