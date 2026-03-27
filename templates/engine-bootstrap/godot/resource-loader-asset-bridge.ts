import {
    type GodotAssetBridge,
    type GodotResolvedAssetAddress
} from "fl-framework";

/**
 * Godot ResourceLoader 宿主接口示例。
 * 项目侧可以由 GDScript、C# 或 Native bridge 实现该接口。
 */
export interface GodotResourceLoaderHost {
    /**
     * 按资源键加载普通资源。
     * @param resourceKey 资源键，通常是 `res://...`。
     * @returns 资源对象。
     */
    loadAsset<T>(resourceKey: string): Promise<T>;

    /**
     * 按资源键加载场景或预制体。
     * @param resourceKey 资源键。
     * @returns 场景或预制体对象。
     */
    loadScene(resourceKey: string): Promise<Object>;

    /**
     * 按资源键加载资源包、资源组或项目自定义分组对象。
     * @param resourceKey 资源键。
     * @returns 分组对象。
     */
    loadGroup<T>(resourceKey: string): Promise<T>;

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @param ext 扩展参数。
     * @returns 远程资源对象。
     */
    loadRemote<T>(url: string, ext?: Object): Promise<T>;
}

/**
 * Godot ResourceLoader 资源桥接示例。
 * 这层只负责把 `fl-framework` 的统一资源语义映射到项目自己的 Godot 宿主。
 */
export class GodotResourceLoaderAssetBridge implements GodotAssetBridge {
    /**
     * @param host 项目侧 ResourceLoader 宿主。
     */
    constructor(private readonly host: GodotResourceLoaderHost) {
    }

    /**
     * 加载普通资源。
     * @param address 解析后的 Godot 资源地址。
     * @returns 资源对象。
     */
    loadAsset<T>(address: GodotResolvedAssetAddress): Promise<T> {
        return this.host.loadAsset<T>(address.resourceKey);
    }

    /**
     * 加载场景或预制体资源。
     * @param address 解析后的 Godot 资源地址。
     * @returns 场景或预制体对象。
     */
    loadPrefab(address: GodotResolvedAssetAddress): Promise<Object> {
        return this.host.loadScene(address.resourceKey);
    }

    /**
     * 加载资源包或资源分组。
     * @param address 解析后的 Godot 资源地址。
     * @returns 分组对象。
     */
    loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T> {
        return this.host.loadGroup<T>(address.resourceKey);
    }

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @param ext 扩展参数。
     * @returns 远程资源对象。
     */
    loadRemote<T>(url: string, ext?: Object): Promise<T> {
        return this.host.loadRemote<T>(url, ext);
    }
}
