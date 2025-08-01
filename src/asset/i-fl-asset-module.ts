import { Constructor } from "../base/data-struct/type";
import { FLLoadCompleteCallback, FLLoadProgressCallback } from "./enum/asset-type";
import { FLLoadAssetCallbacks } from "./fl-load-asset-callbacks";
import { FLAssetHandle } from "./handle/fl-asset-handle";
import { IFLLoadAssetAgentHelper } from "./i-fl-load-asset-agent-helper";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 11:33:58
 * @LastEditTime: 2025-06-09 14:48:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\i-fl-asset-module.ts
 * @Description: 资源管理器接口。
 */
export interface IFLAssetModule {

    /**
     * 获取资源。
     * @param assetName 资源名称。
     * @returns 资源。
    */
    getAsset(assetName: string): Object;

    /**
     * 获取资源。
     * @param assetName 资源名称。
     * @returns 资源。
    */
    getAsset<T>(assetName: string): T;

    /**
     * 加载资源。
     * @param assetName 资源名称。
     * @param assetType 资源类型。
     * @returns 资源。
    */
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载资源。
     * @param assetName 资源名称。
     * @param assetType 资源类型。
     * @returns Promise对象。
    */
    loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;


    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;

    /**
     * 使用 url 加载远程资源，例如音频，图片，文本等等。
     * @param url 资源的 URL 链接。
     * @param ext 一些可选参数。
    */
    loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;

    /**
     *加载AB包(是否实现与引擎有关) 
     * @param bundleName 
     * @param loadAssetCallback 
    */
    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;
    loadBundleAsync<T>(bundleName: string): Promise<T>;


    /**
     * 加载预制体
     * @param bundleName 
     * @param assetName 
     * @param loadAssetCallback 
    */
    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载预制体
     * @param bundleName
     * @param assetName
     * @returns Promise对象。
     * @description 加载资源的回调函数，参数为资源名称、资源、加载耗时、用户自定义数据。
    */
    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;



    /**
     * 添加加载资源代理辅助器。
     * @param helper 加载资源代理辅助器。
    */
    addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
}