import { Constructor, FLEventHandlerType } from "../base/data-struct/type";
import { FLLoadCompleteCallback, FLLoadProgressCallback } from "./enum/asset-type";
import { LoadAssetAgentHelperErrorEventArgs } from "./event-args/load-asset-agent-helper-error-event-args";
import { LoadAssetAgentHelperLoadCompleteEventArgs } from "./event-args/load-asset-agent-helper-load-complete-event-args";
import { LoadAssetAgentHelperUpdateEventArgs } from "./event-args/load-asset-agent-helper-update-event-args";
import { FLLoadAssetCallbacks } from "./fl-load-asset-callbacks";
import { FLAssetHandle } from "./handle/fl-asset-handle";

/*
 * @Author: Feeling
 * @Date: 2025-04-30 13:40:20
 * @LastEditTime: 2025-06-09 16:21:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\i-fl-load-asset-agent-helper.ts
 * @Description: 加载资源代理辅助器接口。
*/
export interface IFLLoadAssetAgentHelper {
    /**
     * 加载资源代理辅助器异步加载资源更新事件。
    */
    LoadAssetAgentHelperUpdate: FLEventHandlerType<LoadAssetAgentHelperUpdateEventArgs>;

    /**
     * 加载资源代理辅助器异步加载资源完成事件。
    */
    LoadAssetAgentHelperLoadComplete: FLEventHandlerType<LoadAssetAgentHelperLoadCompleteEventArgs>;

    /**
     * 加载资源代理辅助器错误事件。
    */
    LoadAssetAgentHelperError: FLEventHandlerType<LoadAssetAgentHelperErrorEventArgs>;


    /**
    * 加载资源。
    * @param assetName 资源名称。
    * @param assetType 资源类型。
    * @returns 资源。
    * @description 
   */
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;

    /**
     * 异步加载资源。
     * @param assetName 资源名称。
     * @param assetType 资源类型。
     * @returns Promise对象。
    */
    loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;


    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;
    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;

    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;

    /**
     * 使用 url 加载远程资源，例如音频，图片，文本等等。
     * @param url 资源的 URL 链接。
     * @param ext 一些可选参数。
    */
    loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;


    /**
     *加载AB包 
     * @param bundleName 
     * @param loadAssetCallback 
    */
    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;
    loadBundleAsync<T>(bundleName: string): Promise<T>;

}