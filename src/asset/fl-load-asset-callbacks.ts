import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { LoadAssetDependencyAssetCallback, LoadAssetFailureCallback, LoadAssetSuccessCallback, LoadAssetUpdateCallback } from "./enum/asset-type";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 17:00:46
 * @LastEditTime: 2025-03-25 17:32:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\fl-load-asset-callbacks.ts
 * @Description: 加载资源回调函数集。
 */
export class FLLoadAssetCallbacks {
    private readonly _loadAssetSuccessCallback: LoadAssetSuccessCallback;
    private readonly _loadAssetFailureCallback?: LoadAssetFailureCallback;
    private readonly _loadAssetUpdateCallback?: LoadAssetUpdateCallback;
    private readonly _loadAssetDependencyAssetCallback?: LoadAssetDependencyAssetCallback;

    constructor(loadAssetSuccessCallback: LoadAssetSuccessCallback, loadAssetFailureCallback?: LoadAssetFailureCallback, loadAssetUpdateCallback?: LoadAssetUpdateCallback, loadAssetDependencyAssetCallback?: LoadAssetDependencyAssetCallback) {
        if (!loadAssetSuccessCallback) {
            throw new FlFrameworkException("Load asset success callback is invalid.");
        }
        this._loadAssetSuccessCallback = loadAssetSuccessCallback;
        this._loadAssetFailureCallback = loadAssetFailureCallback;
        this._loadAssetUpdateCallback = loadAssetUpdateCallback;
        this._loadAssetDependencyAssetCallback = loadAssetDependencyAssetCallback;
    }

    /**
     * 加载资源成功回调函数。
    */
    get loadAssetSuccessCallback(): LoadAssetSuccessCallback {
        return this._loadAssetSuccessCallback;
    }

    /**
     * 加载资源失败回调函数。
    */
    get loadAssetFailureCallback(): LoadAssetFailureCallback | undefined {
        return this._loadAssetFailureCallback;
    }
    /**
     * 加载资源更新回调函数。
    */
    get loadAssetUpdateCallback(): LoadAssetUpdateCallback | undefined {
        return this._loadAssetUpdateCallback;
    }

    /**
     * 加载资源依赖资源回调函数。
    */
    get loadAssetDependencyAssetCallback(): LoadAssetDependencyAssetCallback | undefined {
        return this._loadAssetDependencyAssetCallback;
    }
}