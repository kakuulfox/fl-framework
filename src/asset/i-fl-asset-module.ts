import { Constructor } from "../base/data-struct/type";
import { FLLoadCompleteCallback } from "./enum/asset-type";
import { FLAssetHandle } from "./handle/fl-asset-handle";
import { IFLLoadAssetAgentHelper } from "./i-fl-load-asset-agent-helper";

/**
 * 资源模块接口。
 */
export interface IFLAssetModule {
    /**
     * 按资源名获取已缓存资源。
     * @param assetName 资源名称。
     * @returns 已缓存的资源对象。
     */
    getAsset(assetName: string): Object;

    /**
     * 按资源名获取已缓存资源。
     * @param assetName 资源名称。
     * @returns 已缓存的资源对象。
     */
    getAsset<T>(assetName: string): T;

    /**
     * 按资源包和资源名获取已缓存资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @returns 已缓存的资源对象。
     */
    getAsset(bundleName: string, assetName: string): Object;

    /**
     * 按资源包和资源名获取已缓存资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @returns 已缓存的资源对象。
     */
    getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T;

    /**
     * 加载指定资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载指定资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @returns 资源句柄异步结果。
     */
    loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;

    /**
     * 加载远程资源。
     * @param url 资源地址。
     * @param loadAssetCallback 资源加载完成回调。
     * @param ext 扩展参数。
     */
    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;

    /**
     * 异步加载远程资源。
     * @param url 资源地址。
     * @param ext 扩展参数。
     * @returns 远程资源异步结果。
     */
    loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;

    /**
     * 加载资源包。
     * @param bundleName 资源包名称。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载资源包。
     * @param bundleName 资源包名称。
     * @returns 资源包异步结果。
     */
    loadBundleAsync<T>(bundleName: string): Promise<T>;

    /**
     * 加载预制体资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载预制体资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @returns 预制体资源句柄异步结果。
     */
    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;

    /**
     * 注册资源加载代理辅助器。
     * @param helper 辅助器实例。
     */
    addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
}
