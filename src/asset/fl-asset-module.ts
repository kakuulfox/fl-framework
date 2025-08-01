

/*
 * @Author: Feeling
 * @Date: 2025-04-22 15:13:03
 * @LastEditTime: 2025-06-09 15:18:23
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\fl-asset-module.ts
 * @Description: 
 */
import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FLLoadCompleteCallback, FLLoadProgressCallback } from "./enum/asset-type";
import { FLLoadAssetCallbacks } from "./fl-load-asset-callbacks";
import { FLAssetHandle } from "./handle/fl-asset-handle";
import { IFLAssetModule } from "./i-fl-asset-module";
import { IFLLoadAssetAgentHelper } from "./i-fl-load-asset-agent-helper";
export class FLAssetModule extends FLFrameworkModule implements IFLAssetModule {

    private _assetHelper: IFLLoadAssetAgentHelper;
    addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void {
        this._assetHelper = helper;
    }
    public override update(elapseSeconds: number, realElapseSec: number): void {

    }
    getAsset(assetName: string): Object;
    getAsset<T>(assetName: string): T;
    getAsset(assetName: any): Object {
        return null;
    }
    loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadAsset(bundleName, assetName, assetType, loadAssetCallback);
    }
    async loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>> {
        this.checkAssetHelperValid();
        return this._assetHelper.loadAssetAsync(bundleName, assetName, assetType);
    }

    loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadRemote(url, loadAssetCallback, ext);
    }

    loadRemoteAsync<T>(url: string, ext?: Object): Promise<T> {
        this.checkAssetHelperValid();
        return this._assetHelper.loadRemoteAsync(url, ext);
    }

    loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadPrefab(bundleName, assetName, loadAssetCallback);
    }

    /**
     * 异步加载预制体
     * @param bundleName
     * @param assetName
     * @returns Promise对象。
     * @description 加载资源的回调函数，参数为资源名称、资源、加载耗时、用户自定义数据。
    */
    loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle> {
        this.checkAssetHelperValid();
        return this._assetHelper.loadPrefabAsync(bundleName, assetName);
    }


    private checkAssetHelperValid(): void {
        if (!this._assetHelper) {
            throw new FlFrameworkException("Asset helper is invalid.");
        }
    }

    loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void {
        this.checkAssetHelperValid();
        this._assetHelper.loadBundle(bundleName, loadAssetCallback);
    }
    loadBundleAsync<T>(bundleName: string): Promise<T> {
        this.checkAssetHelperValid();
        return this._assetHelper.loadBundleAsync<T>(bundleName);
    }

}