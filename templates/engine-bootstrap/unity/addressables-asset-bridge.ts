import {
    type UnityAssetBridge,
    type UnityResolvedAssetAddress
} from "fl-framework";

/**
 * Unity Addressables 宿主接口示例。
 * 项目侧可以由 C# 宿主、Puerts bridge 或其它运行时包装层实现该接口。
 */
export interface UnityAddressablesHost {
    /**
     * 按 Addressables key 加载普通资源。
     * @param key Addressables key。
     * @returns 资源对象。
     */
    loadAsset<T>(key: string): Promise<T>;

    /**
     * 按 Addressables key 加载预制体。
     * @param key Addressables key。
     * @returns 预制体对象。
     */
    loadPrefab(key: string): Promise<Object>;

    /**
     * 按 Addressables key 加载资源包、标签组或项目自定义分组对象。
     * @param key Addressables key。
     * @returns 分组对象。
     */
    loadGroup<T>(key: string): Promise<T>;

    /**
     * 加载远程资源。
     * @param url 远程 URL。
     * @param ext 扩展参数。
     * @returns 远程资源对象。
     */
    loadRemote<T>(url: string, ext?: Object): Promise<T>;
}

/**
 * Unity Addressables 资源桥接示例。
 * 这层只负责把 `fl-framework` 的统一资源语义映射到项目自己的 Addressables 宿主。
 */
export class UnityAddressablesAssetBridge implements UnityAssetBridge {
    /**
     * @param host 项目侧 Addressables 宿主。
     */
    constructor(private readonly host: UnityAddressablesHost) {
    }

    /**
     * 加载普通资源。
     * @param address 解析后的 Unity 资源地址。
     * @returns 资源对象。
     */
    loadAsset<T>(address: UnityResolvedAssetAddress): Promise<T> {
        return this.host.loadAsset<T>(address.addressKey);
    }

    /**
     * 加载预制体资源。
     * @param address 解析后的 Unity 资源地址。
     * @returns 预制体对象。
     */
    loadPrefab(address: UnityResolvedAssetAddress): Promise<Object> {
        return this.host.loadPrefab(address.addressKey);
    }

    /**
     * 加载资源包或资源分组。
     * @param address 解析后的 Unity 资源地址。
     * @returns 分组对象。
     */
    loadBundle<T>(address: UnityResolvedAssetAddress): Promise<T> {
        return this.host.loadGroup<T>(address.addressKey);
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
