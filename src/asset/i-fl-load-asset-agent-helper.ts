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
/**
 * flload资源agent辅助器接口。
 */
export interface IFLLoadAssetAgentHelper {
                        /**
     * load资源agent辅助器update。
     */
    LoadAssetAgentHelperUpdate: FLEventHandlerType<LoadAssetAgentHelperUpdateEventArgs>;

                        /**
     * load资源agent辅助器loadcomplete。
     */
    LoadAssetAgentHelperLoadComplete: FLEventHandlerType<LoadAssetAgentHelperLoadCompleteEventArgs>;

                        /**
     * load资源agent辅助器error。
     */
    LoadAssetAgentHelperError: FLEventHandlerType<LoadAssetAgentHelperErrorEventArgs>;


                        /**
     * 加载资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;

                        /**
     * 异步加载资源。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param assetType 资源类型构造函数。
     * @returns 异步结果。
     */
    loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;


                            /**
     * 加载预制体。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @param loadAssetCallback 资源加载完成回调。
     */
    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;
                            /**
     * 异步加载预制体。
     * @param bundleName 资源包名称。
     * @param assetName 资源名称。
     * @returns 异步结果。
     */
    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;

                            /**
     * 加载远程。
     * @param url 资源地址。
     * @param loadAssetCallback 资源加载完成回调。
     * @param ext 扩展参数。
     */
    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;

                        /**
     * 异步加载远程。
     * @param url 资源地址。
     * @param ext 扩展参数。
     * @returns 异步结果。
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
     * @returns 异步结果。
     */
    loadBundleAsync<T>(bundleName: string): Promise<T>;

}
